<?php

namespace App\Services;

use App\Data\ExternalResource\Facets;
use App\Data\ExternalResource\SearchData;
use App\Data\ExternalResource\SyncReport;
use App\Data\ExternalResource\UpsertData;
use App\Enums\ExternalResource\ResourceKind;
use App\Enums\ExternalResource\ResourceSection;
use App\Events\ExternalResource\ExternalResourceCreated;
use App\Events\ExternalResource\ExternalResourceDeleted;
use App\Events\ExternalResource\ExternalResourceUpdated;
use App\Models\ExternalResource;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Throwable;

final class ExternalResourceService
{
    public const int FACET_TAG_LIMIT = 24;

    /**
     * @return LengthAwarePaginator<int, ExternalResource>
     */
    public function search(SearchData $data): LengthAwarePaginator
    {
        $query = ExternalResource::query();

        if ($data->section) {
            $query->inSection($data->section);
        }
        if ($data->kind) {
            $query->ofKind($data->kind);
        }
        if ($data->tag) {
            $query->withTag($data->tag);
        }
        if ($data->query) {
            $query->search($data->query, $data->locale);
        }

        return $query->ordered()->paginate(perPage: $data->perPage, page: $data->page);
    }

    /**
     * Kind counts and the most used tags, optionally within one section.
     */
    public function facets(?ResourceSection $section): Facets
    {
        $kinds = $section?->kinds() ?? ResourceKind::cases();
        $kindValues = array_map(static fn (ResourceKind $kind): string => $kind->value, $kinds);

        $counts = ExternalResource::query()
            ->whereIn('kind', $kindValues)
            ->toBase()
            ->selectRaw('kind, count(*) as total')
            ->groupBy('kind')
            ->pluck('total', 'kind');

        $tags = DB::table('external_resources')
            ->crossJoin(DB::raw('jsonb_array_elements_text(external_resources.tags) as tag'))
            ->whereIn('kind', $kindValues)
            ->selectRaw('tag, count(*) as total')
            ->groupBy('tag')
            ->orderByDesc('total')
            ->orderBy('tag')
            ->limit(self::FACET_TAG_LIMIT)
            ->get();

        return new Facets(
            kinds: array_values(array_filter(array_map(
                static fn (ResourceKind $kind): array => ['kind' => $kind, 'count' => (int) ($counts[$kind->value] ?? 0)],
                $kinds,
            ), static fn (array $facet): bool => $facet['count'] > 0)),
            tags: array_values($tags->map(static fn (object $row): array => [
                'tag' => (string) $row->tag,
                'count' => (int) $row->total,
            ])->all()),
        );
    }

    /**
     * Makes the table match the catalog: creates, updates and deletes entries
     * by slug in one transaction. Events fire after commit, only for real changes.
     *
     * @param list<UpsertData> $entries
     *
     * @throws Throwable
     */
    public function sync(array $entries): SyncReport
    {
        return DB::transaction(function () use ($entries): SyncReport {
            $existing = ExternalResource::query()->get()->keyBy('slug');
            $created = $updated = $unchanged = 0;

            foreach ($entries as $entry) {
                $resource = $existing->pull($entry->slug);

                if (!$resource instanceof ExternalResource) {
                    $this->create($entry);
                    $created++;
                } elseif ($this->update($resource, $entry)) {
                    $updated++;
                } else {
                    $unchanged++;
                }
            }

            $existing->each(fn (ExternalResource $resource) => $this->delete($resource));

            return new SyncReport($created, $updated, $unchanged, $existing->count());
        });
    }

    public function create(UpsertData $data): ExternalResource
    {
        $resource = ExternalResource::query()->create($data->attributes());

        event(new ExternalResourceCreated($resource));

        return $resource;
    }

    /**
     * @return bool Whether anything changed.
     */
    public function update(ExternalResource $resource, UpsertData $data): bool
    {
        $resource->fill($data->attributes());

        if (!$resource->isDirty()) {
            return false;
        }

        $changed = array_keys($resource->getDirty());
        $resource->saveOrFail();

        event(new ExternalResourceUpdated($resource, $changed));

        return true;
    }

    public function delete(ExternalResource $resource): void
    {
        $resource->deleteOrFail();

        event(new ExternalResourceDeleted($resource));
    }
}
