<?php

namespace App\Console\Commands\Content;

use App\Exceptions\Content\InvalidSourceCatalogException;
use App\Services\Content\ContentSourceService;
use App\Services\Content\SourceCatalog;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Throwable;

/**
 * The sources file is the source of truth, like the curated catalog: adding a source is a pull request to
 * database/data/content-sources.json, and this command (run on every deploy by the `migrate` Compose service) makes
 * the database match it without touching any source's runtime state.
 */
#[Signature('content:sources-sync {--path= : Sources file (defaults to database/data/content-sources.json)}')]
#[Description('Sync the content sources from their JSON file')]
final class SyncContentSourcesCommand extends Command
{
    /**
     * @throws Throwable
     */
    public function handle(SourceCatalog $catalog, ContentSourceService $sources): int
    {
        $path = (string) ($this->option('path') ?: database_path('data/content-sources.json'));

        try {
            $entries = $catalog->load($path);
        } catch (InvalidSourceCatalogException $e) {
            foreach ($e->errors as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        $report = $sources->sync($entries);

        $this->info(sprintf(
            'Content sources synced: %d created, %d updated, %d unchanged, %d disabled.',
            $report->created,
            $report->updated,
            $report->unchanged,
            $report->disabled,
        ));

        return self::SUCCESS;
    }
}
