<?php

namespace App\Jobs\Content;

use App\Enums\Queue;
use App\Models\ContentSource;
use App\Services\Content\IngestionService;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Synchronizes one source. One job per source, unique while queued or running: a slow source cannot pile up copies of
 * itself, and one failing source never blocks another (each job is independent and the service never throws).
 */
final class IngestSourceJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 120;

    public int $uniqueFor = 900;

    public function __construct(
        public readonly string $sourceId,
    ) {
        $this->onQueue(Queue::Ingestion->value);
    }

    public function uniqueId(): string
    {
        return $this->sourceId;
    }

    public function handle(IngestionService $ingestion): void
    {
        $source = ContentSource::query()->find($this->sourceId);

        // Disabled or deleted since it was queued: nothing to do.
        if ($source === null || !$source->enabled) {
            return;
        }

        $ingestion->run($source);
    }
}
