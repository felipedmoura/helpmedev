<?php

namespace App\Listeners\Logs;

use App\Enums\Log\LogAction;
use App\Events\Health\DependencyStatusChanged;
use App\Services\AuditLogService;
use Psr\Log\LogLevel;

final class HealthLogsListener
{
    public function __construct(
        private readonly AuditLogService $audit,
    ) {}

    public function handleDependencyStatusChanged(DependencyStatusChanged $event): void
    {
        $this->audit->record(
            action: LogAction::Health_DependencyStatusChanged,
            context: [
                'dependency' => $event->dependency->value,
                'old' => $event->old->value,
                'new' => $event->new->value,
            ],
            level: $event->new->isUp() ? LogLevel::INFO : LogLevel::WARNING,
        );
    }
}
