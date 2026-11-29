<?php

namespace App\Listeners\Logs;

use App\Enums\Dns\DnsRecordType;
use App\Enums\Log\LogAction;
use App\Events\Dns\DnsLookupPerformed;
use App\Events\Dns\DnsReversePerformed;
use App\Services\AuditLogService;

final class DnsLogsListener
{
    public function __construct(
        private readonly AuditLogService $audit,
    ) {}

    public function handleReversePerformed(DnsReversePerformed $event): void
    {
        $this->audit->record(LogAction::Dns_ReversePerformed, [
            'status' => $event->status->value,
            'names' => $event->names,
            'cached' => $event->cached,
            'duration_ms' => $event->durationMs,
        ]);
    }

    public function handleLookupPerformed(DnsLookupPerformed $event): void
    {
        $this->audit->record(LogAction::Dns_LookupPerformed, [
            'types' => array_map(static fn (DnsRecordType $type): string => $type->value, $event->types),
            'cached' => $event->cached,
            'duration_ms' => $event->durationMs,
        ]);
    }
}
