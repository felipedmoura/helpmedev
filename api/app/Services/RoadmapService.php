<?php

namespace App\Services;

use App\Data\Roadmap\SyncReport;
use App\Data\Roadmap\UpsertData;
use App\Enums\Roadmap\RoadmapStatus;
use App\Events\Roadmap\RoadmapSynced;
use App\Events\Roadmap\RoadmapVoteChanged;
use App\Exceptions\Roadmap\RoadmapItemClosedException;
use App\Models\RoadmapItem;
use App\Models\RoadmapVote;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Throwable;

final class RoadmapService
{
    /**
     * Every item with its vote count: columns in board order, then by position, votes and title.
     *
     * @return Collection<int, RoadmapItem>
     */
    public function board(): Collection
    {
        $order = array_flip(RoadmapStatus::values());

        return RoadmapItem::query()
            ->withCount('votes')
            ->get()
            ->sortBy([
                static fn (RoadmapItem $a, RoadmapItem $b): int => $order[$a->status->value] <=> $order[$b->status->value],
                // Shipped items: newest first. Open items: curated position, then most voted.
                fn (RoadmapItem $a, RoadmapItem $b): int => $a->status === RoadmapStatus::Done
                    ? $this->shippedAt($b) <=> $this->shippedAt($a)
                    : [$a->position, $b->votes_count] <=> [$b->position, $a->votes_count],
                static fn (RoadmapItem $a, RoadmapItem $b): int => $a->slug <=> $b->slug,
            ])
            ->values();
    }

    private function shippedAt(RoadmapItem $item): int
    {
        return $item->shipped_on instanceof CarbonImmutable ? $item->shipped_on->getTimestamp() : 0;
    }

    /**
     * Counts the voter once per item. Repeating a vote is a no-op, so clients can retry safely.
     *
     * @throws RoadmapItemClosedException
     */
    public function vote(RoadmapItem $item, string $voter): int
    {
        $this->assertOpen($item);

        $created = RoadmapVote::query()->insertOrIgnore([
            'roadmap_item_id' => $item->id,
            'voter_hash' => $this->hash($voter),
            'created_at' => now(),
        ]);

        if ($created > 0) {
            event(new RoadmapVoteChanged($item->status, added: true));
        }

        return $this->count($item);
    }

    /**
     * @throws RoadmapItemClosedException
     */
    public function unvote(RoadmapItem $item, string $voter): int
    {
        $this->assertOpen($item);

        $deleted = RoadmapVote::query()
            ->where('roadmap_item_id', $item->id)
            ->where('voter_hash', $this->hash($voter))
            ->delete();

        if ($deleted > 0) {
            event(new RoadmapVoteChanged($item->status, added: false));
        }

        return $this->count($item);
    }

    /**
     * Makes the table match the roadmap file: creates, updates and deletes items by slug in one transaction.
     * Votes of surviving items are untouched; a deleted item takes its votes with it.
     *
     * @param list<UpsertData> $entries
     *
     * @throws Throwable
     */
    public function sync(array $entries): SyncReport
    {
        return DB::transaction(function () use ($entries): SyncReport {
            $existing = RoadmapItem::query()->get()->keyBy('slug');
            $created = $updated = $unchanged = 0;

            foreach ($entries as $entry) {
                $item = $existing->pull($entry->slug);

                if (!$item instanceof RoadmapItem) {
                    RoadmapItem::query()->create($entry->attributes());
                    $created++;

                    continue;
                }

                $item->fill($entry->attributes());

                if ($item->isDirty()) {
                    $item->saveOrFail();
                    $updated++;
                } else {
                    $unchanged++;
                }
            }

            $existing->each(static fn (RoadmapItem $item) => $item->deleteOrFail());

            $report = new SyncReport($created, $updated, $unchanged, $existing->count());

            event(new RoadmapSynced($report));

            return $report;
        });
    }

    /**
     * Keyed with the app key, so the stored value cannot be matched against a guessed id without the server's secret.
     */
    private function hash(string $voter): string
    {
        return hash_hmac('sha256', strtolower($voter), (string) config('app.key'));
    }

    private function count(RoadmapItem $item): int
    {
        return $item->votes()->count();
    }

    /**
     * @throws RoadmapItemClosedException
     */
    private function assertOpen(RoadmapItem $item): void
    {
        if (!$item->status->acceptsVotes()) {
            throw new RoadmapItemClosedException;
        }
    }
}
