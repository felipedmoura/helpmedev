<?php

namespace App\Listeners\Logs;

use App\Enums\Log\LogAction;
use App\Events\Br\CepLookupPerformed;
use App\Events\Br\CnpjLookupPerformed;
use App\Services\AuditLogService;

final class BrLogsListener
{
    public function __construct(
        private readonly AuditLogService $audit,
    ) {}

    public function handleCepLookupPerformed(CepLookupPerformed $event): void
    {
        $this->audit->record(LogAction::Br_CepLookupPerformed, ['outcome' => $event->outcome, 'cached' => $event->cached]);
    }

    public function handleCnpjLookupPerformed(CnpjLookupPerformed $event): void
    {
        $this->audit->record(LogAction::Br_CnpjLookupPerformed, ['outcome' => $event->outcome, 'cached' => $event->cached]);
    }
}
