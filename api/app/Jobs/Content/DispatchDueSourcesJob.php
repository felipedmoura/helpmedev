<?php

namespace App\Jobs\Content;

use App\Enums\Queue;
use App\Models\ContentSource;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Scheduled every few minutes (routes/console.php): queues a job for each enabled source whose time has come.
 * Does nothing when ingestion is switched off, so the rest of the platform is unaffected.
 */
final class DispatchDueSourcesJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 60;

    public int $uniqueFor = 120;

    /** Seconds between the starts of the jobs queued together, so a first sync does not hit every host at once. */
    private const int STAGGER_SECONDS = 3;

    public function __construct()
    {
        $this->onQueue(Queue::Default->value);
    }

    public function handle(): void
    {
        if (!config('helpmedev.content.ingestion_enabled')) {
            return;
        }

        $due = ContentSource::query()
            ->where('enabled', true)
            ->where(static fn ($query) => $query->whereNull('next_run_at')->orWhere('next_run_at', '<=', CarbonImmutable::now()))
            ->orderByRaw('next_run_at asc nulls first')
            ->get('id');

        foreach ($due->values() as $position => $source) {
            IngestSourceJob::dispatch($source->id)->delay(CarbonImmutable::now()->addSeconds($position * self::STAGGER_SECONDS));
        }
    }
}
