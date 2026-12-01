<?php

namespace App\Console\Commands\Content;

use App\Jobs\Content\IngestSourceJob;
use App\Models\ContentSource;
use App\Services\Content\IngestionService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('content:ingest {source? : Source slug (every enabled source when omitted)} {--now : Run here and wait, instead of queueing}')]
#[Description('Synchronize content sources now, whatever their schedule')]
final class IngestContentCommand extends Command
{
    public function handle(IngestionService $ingestion): int
    {
        $slug = $this->argument('source');

        $sources = ContentSource::query()
            ->where('enabled', true)
            ->when(is_string($slug), static fn ($query) => $query->where('slug', $slug))
            ->orderBy('slug')
            ->get();

        if ($sources->isEmpty()) {
            $this->error(is_string($slug) ? "No enabled source [{$slug}]. See `content:status`." : 'No enabled sources. Run `content:sources-sync` first.');

            return self::FAILURE;
        }

        if (!$this->option('now')) {
            $sources->each(static fn (ContentSource $source) => IngestSourceJob::dispatch($source->id));
            $this->info("Queued {$sources->count()} source(s) for the ingestion queue.");

            return self::SUCCESS;
        }

        $failed = 0;

        foreach ($sources as $source) {
            $run = $ingestion->run($source);

            $failed += $run->outcome->isFailure() ? 1 : 0;

            $this->line(sprintf(
                '%-34s %-12s fetched %-4d new %-4d dupes %-4d rejected %-4d held %-4d %5d ms %s',
                $source->slug,
                $run->outcome->value,
                $run->fetched,
                $run->created,
                $run->merged_duplicates,
                $run->rejected,
                $run->quarantined,
                $run->duration_ms,
                $run->error_code->value ?? '',
            ));
        }

        // A failing source is reported, not fatal: the others ran.
        return $failed === $sources->count() ? self::FAILURE : self::SUCCESS;
    }
}
