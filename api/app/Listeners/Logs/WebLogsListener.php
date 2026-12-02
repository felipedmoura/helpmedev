<?php

namespace App\Listeners\Logs;

use App\Enums\Log\LogAction;
use App\Events\Web\SiteFilesRead;
use App\Events\Web\WebInspected;
use App\Services\AuditLogService;

final class WebLogsListener
{
    public function __construct(
        private readonly AuditLogService $audit,
    ) {}

    public function handleInspected(WebInspected $event): void
    {
        $this->audit->record(LogAction::Web_InspectionPerformed, [
            'hops' => $event->hops,
            'final_status' => $event->finalStatus,
            'failed' => $event->failed,
            'duration_ms' => $event->durationMs,
        ]);
    }

    public function handleFilesRead(SiteFilesRead $event): void
    {
        $this->audit->record(LogAction::Web_SiteFilesRead, [
            'found' => $event->found,
            'failed' => $event->failed,
            'duration_ms' => $event->durationMs,
        ]);
    }
}
