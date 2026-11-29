<?php

namespace App\Listeners\Logs;

use App\Enums\Log\LogAction;
use App\Events\Roadmap\RoadmapSynced;
use App\Events\Roadmap\RoadmapVoteChanged;
use App\Services\AuditLogService;

final class RoadmapLogsListener
{
    public function __construct(
        private readonly AuditLogService $audit,
    ) {}

    public function handleSynced(RoadmapSynced $event): void
    {
        $this->audit->record(LogAction::Roadmap_Synced, [
            'created' => $event->report->created,
            'updated' => $event->report->updated,
            'unchanged' => $event->report->unchanged,
            'deleted' => $event->report->deleted,
        ]);
    }

    public function handleVoteChanged(RoadmapVoteChanged $event): void
    {
        $this->audit->record(LogAction::Roadmap_VoteChanged, [
            'status' => $event->status->value,
            'added' => $event->added,
        ]);
    }
}
