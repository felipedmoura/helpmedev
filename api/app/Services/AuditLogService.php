<?php

namespace App\Services;

use App\Enums\Log\LogAction;
use Illuminate\Support\Facades\Log;
use Psr\Log\LogLevel;

/**
 * Central entry point for audit records. Records are structured log lines on
 * the `audit` channel; the request id is attached automatically via Context.
 *
 * Callers must not pass user-provided content (tool input) or secrets.
 */
final class AuditLogService
{
    /**
     * @param array<string, scalar|list<scalar>|null> $context
     * @param LogLevel::* $level
     */
    public function record(LogAction $action, array $context = [], string $level = LogLevel::INFO): void
    {
        Log::channel('audit')->log($level, $action->value, ['action' => $action->value, ...$context]);
    }
}
