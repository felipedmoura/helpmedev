<?php

namespace App\Listeners\Logs;

use App\Enums\Content\SourceHealth;
use App\Enums\Log\LogAction;
use App\Events\Content\ContentItemStatusChanged;
use App\Events\Content\ContentPruned;
use App\Events\Content\ContentSourceEnabledChanged;
use App\Events\Content\ContentSourceHealthChanged;
use App\Events\Content\ContentSourcesSynced;
use App\Events\Content\IngestionRunCompleted;
use App\Services\AuditLogService;
use Psr\Log\LogLevel;

/**
 * Audit trail of the content ecosystem: counters and codes, never URLs, titles, payloads or credentials.
 */
final class ContentLogsListener
{
    public function __construct(
        private readonly AuditLogService $audit,
    ) {}

    public function handleRunCompleted(IngestionRunCompleted $event): void
    {
        $run = $event->run;

        $this->audit->record(LogAction::Content_IngestionRunCompleted, [
            'source' => $event->sourceSlug,
            'outcome' => $run->outcome->value,
            'fetched' => $run->fetched,
            'created' => $run->created,
            'merged_duplicates' => $run->merged_duplicates,
            'rejected' => $run->rejected,
            'quarantined' => $run->quarantined,
            'error' => $run->error_code?->value,
            'duration_ms' => $run->duration_ms,
        ], $run->outcome->isFailure() ? LogLevel::WARNING : LogLevel::INFO);
    }

    public function handleHealthChanged(ContentSourceHealthChanged $event): void
    {
        $this->audit->record(LogAction::Content_SourceHealthChanged, [
            'source' => $event->source->slug,
            'old' => $event->old->value,
            'new' => $event->new->value,
        ], $event->new === SourceHealth::Failing ? LogLevel::ERROR : LogLevel::INFO);
    }

    public function handleEnabledChanged(ContentSourceEnabledChanged $event): void
    {
        $this->audit->record(LogAction::Content_SourceEnabledChanged, [
            'source' => $event->source->slug,
            'old' => $event->old,
            'new' => $event->new,
        ]);
    }

    public function handleStatusChanged(ContentItemStatusChanged $event): void
    {
        $this->audit->record(LogAction::Content_ItemStatusChanged, [
            'item' => $event->item->id,
            'old' => $event->old->value,
            'new' => $event->new->value,
        ]);
    }

    public function handleSynced(ContentSourcesSynced $event): void
    {
        $this->audit->record(LogAction::Content_SourcesSynced, [
            'created' => $event->report->created,
            'updated' => $event->report->updated,
            'unchanged' => $event->report->unchanged,
            'disabled' => $event->report->disabled,
        ]);
    }

    public function handlePruned(ContentPruned $event): void
    {
        $this->audit->record(LogAction::Content_Pruned, [
            'archived' => $event->report->archived,
            'purged_items' => $event->report->purgedItems,
            'purged_runs' => $event->report->purgedRuns,
        ]);
    }
}
