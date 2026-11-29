<?php

namespace App\Listeners\Logs;

use App\Enums\Log\LogAction;
use App\Events\Mcp\McpToolCalled;
use App\Services\AuditLogService;

final class McpLogsListener
{
    public function __construct(
        private readonly AuditLogService $audit,
    ) {}

    public function handleToolCalled(McpToolCalled $event): void
    {
        $this->audit->record(LogAction::Mcp_ToolCalled, [
            'tool' => $event->tool->value,
            'outcome' => $event->outcome->value,
            'duration_ms' => $event->durationMs,
        ]);
    }
}
