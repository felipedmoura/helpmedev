<?php

namespace App\Listeners\Logs;

use App\Enums\Log\LogAction;
use App\Events\Domain\DomainRdapPerformed;
use App\Services\AuditLogService;

final class DomainLogsListener
{
    public function __construct(
        private readonly AuditLogService $audit,
    ) {}

    public function handleRdapPerformed(DomainRdapPerformed $event): void
    {
        $this->audit->record(LogAction::Domain_RdapPerformed, [
            'outcome' => $event->outcome,
            'cached' => $event->cached,
        ]);
    }
}
