<?php

namespace App\Data\Content;

use Carbon\CarbonImmutable;

/**
 * Everything `content:status` shows, computed from the database and the queue at the moment it is asked for.
 */
final readonly class OperationsReport
{
    /**
     * @param list<SourceStatus> $sources
     * @param array<string, int> $itemsByStatus ContentStatus value → items, all time.
     * @param int|null $queueSize Jobs waiting in the ingestion queue; null when the queue cannot be read.
     */
    public function __construct(
        public CarbonImmutable $generatedAt,
        public array $sources,
        public array $itemsByStatus,
        public int $discoveredLast24Hours,
        public ?int $queueSize,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'generated_at' => $this->generatedAt->toIso8601String(),
            'sources' => array_map(static fn (SourceStatus $source): array => $source->toArray(), $this->sources),
            'items_by_status' => $this->itemsByStatus,
            'discovered_last_24h' => $this->discoveredLast24Hours,
            'queue_size' => $this->queueSize,
        ];
    }
}
