<?php

namespace App\Listeners\Logs;

use App\Enums\Log\LogAction;
use App\Services\AuditLogService;
use Illuminate\Queue\Events\JobFailed;
use Psr\Log\LogLevel;

/**
 * There is no failed-jobs table (no database), so failures are surfaced here.
 * Only the job class and exception type are logged, never the payload.
 */
final class QueueLogsListener
{
    public function __construct(
        private readonly AuditLogService $audit,
    ) {}

    public function handleJobFailed(JobFailed $event): void
    {
        $this->audit->record(
            action: LogAction::Queue_JobFailed,
            context: [
                'job' => $event->job->resolveName(),
                'queue' => $event->job->getQueue(),
                'exception' => $event->exception::class,
            ],
            level: LogLevel::ERROR,
        );
    }
}
