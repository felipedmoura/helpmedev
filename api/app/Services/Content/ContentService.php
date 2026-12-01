<?php

namespace App\Services\Content;

use App\Builders\ContentItemBuilder;
use App\Data\Content\SearchData;
use App\Data\Content\Technology;
use App\Data\Content\TechnologyProfile;
use App\Data\Content\TopicsReport;
use App\Data\Content\TrendStat;
use App\Enums\CacheKey;
use App\Enums\Content\ContentSort;
use App\Models\ContentItem;
use App\Models\ContentSource;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Reading side of the content ecosystem: what the public API, MCP and the web UI see. Only published items ever leave
 * through here.
 */
final class ContentService
{
    public const int TECHNOLOGY_LIMIT = 20;

    public const int RELATED_LIMIT = 8;

    /** The aggregates change slowly and are asked for by every visitor of the feed. */
    private const int TOPICS_TTL_SECONDS = 60;

    public function __construct(
        private readonly Taxonomy $taxonomy,
    ) {}

    /**
     * @return LengthAwarePaginator<int, ContentItem>
     */
    public function search(SearchData $data): LengthAwarePaginator
    {
        $query = ContentItem::query()->published()->with(['primarySource', 'mentions.source']);

        if ($data->topics !== []) {
            $query->withAnyTopic($data->topics);
        }
        if ($data->kind) {
            $query->ofKind($data->kind);
        }
        if ($data->technology) {
            $query->withTechnology($data->technology);
        }
        if ($data->source) {
            $query->fromSource($data->source);
        }
        if ($data->since) {
            $query->since($data->since);
        }
        if ($data->query) {
            $query->search($data->query);
        }

        match ($data->sort) {
            ContentSort::Top => $query->top(),
            ContentSort::Relevance => $query->relevant((string) $data->query),
            ContentSort::Recent => $query->recent(),
        };

        return $query->paginate(perPage: $data->perPage, page: $data->page);
    }

    /**
     * Topics and technologies by volume over 30 days, with whether the last 48 hours are above their usual pace.
     */
    public function topics(): TopicsReport
    {
        return Cache::remember(CacheKey::ContentTopics->key(), self::TOPICS_TTL_SECONDS, function (): TopicsReport {
            $names = array_map(static fn ($technology): string => $technology->name, $this->taxonomy->technologies());

            return new TopicsReport(
                generatedAt: CarbonImmutable::now(),
                topics: $this->trends('topics', null),
                technologies: $this->trends('technologies', self::TECHNOLOGY_LIMIT, $names),
            );
        });
    }

    /**
     * Every technology the taxonomy knows, for choosing one (languages, frameworks...). Independent of what has been
     * discovered: a technology nothing mentions yet is still a place to start learning.
     *
     * @return list<Technology>
     */
    public function technologies(): array
    {
        return array_values($this->taxonomy->technologies());
    }

    /**
     * How a technology connects to others, built from the taxonomy and from what published content mentions together.
     * Nothing is entered by hand: relations appear as content is discovered.
     */
    public function technology(string $id): ?TechnologyProfile
    {
        $technology = $this->taxonomy->technology($id);

        if ($technology === null) {
            return null;
        }

        $since = CarbonImmutable::now()->subDays(90);
        $together = [];

        ContentItem::query()
            ->published()
            ->withTechnology($id)
            ->since($since)
            ->limit(1000)
            ->pluck('technologies')
            ->each(static function (array $technologies) use (&$together, $id): void {
                foreach ($technologies as $other) {
                    if ($other !== $id) {
                        $together[$other] = ($together[$other] ?? 0) + 1;
                    }
                }
            });

        arsort($together);
        $related = [];

        foreach ($together as $otherId => $shared) {
            $other = $this->taxonomy->technology((string) $otherId);

            if ($other !== null && count($related) < self::RELATED_LIMIT) {
                $related[] = ['technology' => $other, 'shared' => $shared];
            }
        }

        return new TechnologyProfile(
            technology: $technology,
            ancestors: array_values(array_filter(array_map($this->taxonomy->technology(...), $this->taxonomy->ancestors($id)))),
            children: $this->taxonomy->children($id),
            related: $related,
            items: ContentItem::query()->published()->withTechnology($id)->since(CarbonImmutable::now()->subDays(30))->count(),
        );
    }

    /**
     * Sources that are collecting, as the public sees them (transparency: where content comes from, and whether each
     * source is working). Configuration, schedules and credentials are not part of it.
     *
     * @return Collection<int, ContentSource>
     */
    public function sources(): Collection
    {
        return ContentSource::query()
            ->where('enabled', true)
            ->withCount(['primaryItems as published_items' => static fn (ContentItemBuilder $items) => $items->published()])
            ->orderBy('name')
            ->get();
    }

    /**
     * @param 'topics'|'technologies' $column
     * @param array<string, string> $names Display names by id.
     * @return list<TrendStat>
     */
    private function trends(string $column, ?int $limit, array $names = []): array
    {
        $now = CarbonImmutable::now();
        $date = ContentItemBuilder::EFFECTIVE_DATE;

        /** @var list<object{id: string, total: int|string, recent: int|string, prior: int|string}> $rows */
        $rows = DB::select(<<<SQL
            select t.value as id,
                   count(*) as total,
                   count(*) filter (where i.d >= ?) as recent,
                   count(*) filter (where i.d >= ? and i.d < ?) as prior
            from (
                select {$column} as list, {$date} as d
                from content_items
                where status = 'published' and {$date} >= ?
            ) i
            cross join lateral jsonb_array_elements_text(i.list) as t(value)
            group by t.value
            order by total desc, id asc
            SQL.($limit === null ? '' : " limit {$limit}"), [$now->subHours(48), $now->subDays(9), $now->subHours(48), $now->subDays(30)]);

        return array_map(static fn (object $row): TrendStat => TrendStat::from(
            id: (string) $row->id,
            name: $names[(string) $row->id] ?? null,
            count: (int) $row->total,
            recent: (int) $row->recent,
            prior: (int) $row->prior,
        ), $rows);
    }
}
