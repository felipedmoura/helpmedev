<?php

namespace App\Data\Content;

use App\Enums\Content\ConnectorType;
use App\Enums\Content\IngestionErrorCode;
use App\Enums\Content\SourceHealth;
use Carbon\CarbonImmutable;

/**
 * One source as an operator sees it: its state now and what its runs did in the last 24 hours.
 */
final readonly class SourceStatus
{
    public function __construct(
        public string $slug,
        public ConnectorType $connector,
        public bool $enabled,
        public SourceHealth $health,
        public int $consecutiveFailures,
        public ?CarbonImmutable $lastSuccessAt,
        public ?CarbonImmutable $nextRunAt,
        public ?IngestionErrorCode $lastError,
        public int $runs,
        public int $failedRuns,
        public int $fetched,
        public int $created,
        public int $duplicates,
        public int $rejected,
        public int $quarantined,
        public ?int $p50Ms,
        public ?int $p95Ms,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'slug' => $this->slug,
            'connector' => $this->connector->value,
            'enabled' => $this->enabled,
            'health' => $this->health->value,
            'consecutive_failures' => $this->consecutiveFailures,
            'last_success_at' => $this->lastSuccessAt?->toIso8601String(),
            'next_run_at' => $this->nextRunAt?->toIso8601String(),
            'last_error' => $this->lastError?->value,
            'last_24h' => [
                'runs' => $this->runs,
                'failed_runs' => $this->failedRuns,
                'fetched' => $this->fetched,
                'created' => $this->created,
                'duplicates' => $this->duplicates,
                'rejected' => $this->rejected,
                'quarantined' => $this->quarantined,
                'duration_p50_ms' => $this->p50Ms,
                'duration_p95_ms' => $this->p95Ms,
            ],
        ];
    }
}
