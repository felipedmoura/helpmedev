<?php

namespace App\Listeners\Logs;

use App\Enums\Log\LogAction;
use App\Events\Tls\TlsChecked;
use App\Services\AuditLogService;

final class TlsLogsListener
{
    public function __construct(
        private readonly AuditLogService $audit,
    ) {}

    public function handleChecked(TlsChecked $event): void
    {
        $this->audit->record(LogAction::Tls_CheckPerformed, [
            'failed' => $event->failed,
            'trusted' => $event->trusted,
            'duration_ms' => $event->durationMs,
        ]);
    }
}
