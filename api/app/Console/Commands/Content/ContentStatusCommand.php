<?php

namespace App\Console\Commands\Content;

use App\Data\Content\SourceStatus;
use App\Enums\Content\SourceHealth;
use App\Services\Content\ContentOperationsService;
use Carbon\CarbonImmutable;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * The operations view of the content ecosystem (there is no admin UI by design, ADR 0031): sources and their health,
 * what the last 24 hours of runs did, items per state and the queue, all read from live data.
 */
#[Signature('content:status {--json : Machine-readable output}')]
#[Description('Show the health of the content sources and what ingestion did in the last 24 hours')]
final class ContentStatusCommand extends Command
{
    public function handle(ContentOperationsService $operations): int
    {
        $report = $operations->report();

        if ($this->option('json')) {
            $this->line((string) json_encode($report->toArray(), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

            return self::SUCCESS;
        }

        $this->table(
            ['Source', 'Health', 'On', 'Last success', 'Next run', 'Last error', 'Runs', 'Failed', 'New', 'Dupes', 'Rejected', 'Held', 'p50 ms', 'p95 ms'],
            array_map(fn (SourceStatus $source): array => [
                $source->slug,
                $this->health($source->health),
                $source->enabled ? 'yes' : 'no',
                $this->ago($source->lastSuccessAt),
                $this->when($source->nextRunAt),
                $source->lastError->value ?? '',
                $source->runs,
                $source->failedRuns,
                $source->created,
                $source->duplicates,
                $source->rejected,
                $source->quarantined,
                $source->p50Ms ?? '',
                $source->p95Ms ?? '',
            ], $report->sources),
        );

        $this->newLine();
        $this->line('Items: '.implode(', ', array_map(static fn (string $status, int $total): string => "{$status} {$total}", array_keys($report->itemsByStatus), $report->itemsByStatus)));
        $this->line("Discovered in the last 24 hours: {$report->discoveredLast24Hours}");
        $this->line('Ingestion queue: '.($report->queueSize === null ? 'unavailable' : "{$report->queueSize} waiting"));

        return self::SUCCESS;
    }

    private function health(SourceHealth $health): string
    {
        return match ($health) {
            SourceHealth::Healthy => '<info>healthy</info>',
            SourceHealth::Degraded => '<comment>degraded</comment>',
            SourceHealth::Failing => '<error>failing</error>',
            SourceHealth::Unknown => 'unknown',
        };
    }

    private function ago(?CarbonImmutable $moment): string
    {
        return $moment === null ? 'never' : $moment->diffForHumans(short: true);
    }

    private function when(?CarbonImmutable $moment): string
    {
        return $moment === null ? 'due' : ($moment->isPast() ? 'due' : $moment->diffForHumans(short: true));
    }
}
