<?php

namespace App\Services\Content;

use App\Data\Content\OperationsReport;
use App\Data\Content\SourceStatus;
use App\Enums\Content\ContentStatus;
use App\Enums\Queue as QueueName;
use App\Models\ContentItem;
use App\Models\ContentSource;
use App\Models\IngestionRun;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Queue;
use Throwable;

/**
 * The operator's view of the ecosystem. Every number is read from the tables the ingestion writes (runs, sources,
 * items) or from the queue: nothing is stored for display, so it cannot drift from what actually happened.
 */
final class ContentOperationsService
{
    public function report(): OperationsReport
    {
        $now = CarbonImmutable::now();
        $since = $now->subDay();

        $runs = IngestionRun::query()
            ->toBase()
            ->where('started_at', '>=', $since)
            ->selectRaw(<<<'SQL'
                source_id,
                count(*) as runs,
                count(*) filter (where outcome = 'failed') as failed_runs,
                coalesce(sum(fetched), 0) as fetched,
                coalesce(sum(created), 0) as created,
                coalesce(sum(merged_duplicates), 0) as duplicates,
                coalesce(sum(rejected), 0) as rejected,
                coalesce(sum(quarantined), 0) as quarantined,
                percentile_cont(0.5) within group (order by duration_ms) as p50,
                percentile_cont(0.95) within group (order by duration_ms) as p95
            SQL)
            ->groupBy('source_id')
            ->get()
            ->keyBy('source_id');

        $sources = ContentSource::query()->orderBy('slug')->get()->map(static function (ContentSource $source) use ($runs): SourceStatus {
            $row = $runs->get($source->id);

            return new SourceStatus(
                slug: $source->slug,
                connector: $source->connector,
                enabled: $source->enabled,
                health: $source->health,
                consecutiveFailures: $source->consecutive_failures,
                lastSuccessAt: $source->last_success_at,
                nextRunAt: $source->next_run_at,
                lastError: $source->last_error_code,
                runs: (int) ($row->runs ?? 0),
                failedRuns: (int) ($row->failed_runs ?? 0),
                fetched: (int) ($row->fetched ?? 0),
                created: (int) ($row->created ?? 0),
                duplicates: (int) ($row->duplicates ?? 0),
                rejected: (int) ($row->rejected ?? 0),
                quarantined: (int) ($row->quarantined ?? 0),
                p50Ms: isset($row->p50) ? (int) round((float) $row->p50) : null,
                p95Ms: isset($row->p95) ? (int) round((float) $row->p95) : null,
            );
        })->all();

        $byStatus = ContentItem::query()->toBase()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');
        $itemsByStatus = [];

        foreach (ContentStatus::cases() as $status) {
            $itemsByStatus[$status->value] = (int) ($byStatus[$status->value] ?? 0);
        }

        return new OperationsReport(
            generatedAt: $now,
            sources: array_values($sources),
            itemsByStatus: $itemsByStatus,
            discoveredLast24Hours: ContentItem::query()->where('discovered_at', '>=', $since)->count(),
            queueSize: $this->queueSize(),
        );
    }

    private function queueSize(): ?int
    {
        try {
            return Queue::size(QueueName::Ingestion->value);
        } catch (Throwable) {
            return null;
        }
    }
}
