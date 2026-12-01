<?php

namespace App\Services\Content;

use App\Data\Content\SourcesSyncReport;
use App\Data\Content\SourceUpsertData;
use App\Events\Content\ContentSourceEnabledChanged;
use App\Events\Content\ContentSourcesSynced;
use App\Models\ContentSource;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Keeps the sources table in step with `content-sources.json` without ever touching a source's runtime state
 * (cursor, health, failures, schedule): a deploy must not make a failing source look healthy or reset its progress.
 */
final class ContentSourceService
{
    /**
     * Creates new sources, updates changed policy and disables (never deletes) sources removed from the file, so
     * their items, runs and history stay.
     *
     * @param list<SourceUpsertData> $entries
     *
     * @throws Throwable
     */
    public function sync(array $entries): SourcesSyncReport
    {
        $report = DB::transaction(function () use ($entries): SourcesSyncReport {
            $existing = ContentSource::query()->get()->keyBy('slug');
            $created = $updated = $unchanged = $disabled = 0;

            foreach ($entries as $entry) {
                $source = $existing->pull($entry->slug);

                if (!$source instanceof ContentSource) {
                    ContentSource::query()->create($entry->attributes());
                    $created++;

                    continue;
                }

                $source->fill($entry->attributes());

                if ($source->isDirty()) {
                    $source->saveOrFail();
                    $updated++;
                } else {
                    $unchanged++;
                }
            }

            foreach ($existing as $removed) {
                if ($removed->enabled) {
                    $this->setEnabled($removed, false);
                    $disabled++;
                }
            }

            return new SourcesSyncReport($created, $updated, $unchanged, $disabled);
        });

        event(new ContentSourcesSynced($report));

        return $report;
    }

    /**
     * Turns a source on or off. Enabling also makes it due immediately.
     */
    public function setEnabled(ContentSource $source, bool $enabled): ContentSource
    {
        if ($source->enabled === $enabled) {
            return $source;
        }

        $old = $source->enabled;
        $source->enabled = $enabled;

        if ($enabled) {
            $source->next_run_at = null;
        }

        $source->saveOrFail();

        event(new ContentSourceEnabledChanged($source, $old, $enabled));

        return $source;
    }
}
