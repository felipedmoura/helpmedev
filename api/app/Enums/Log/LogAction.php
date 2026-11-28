<?php

namespace App\Enums\Log;

/**
 * Single catalogue of audit log actions, pattern `domain.action`.
 */
enum LogAction: string
{
    case Dns_LookupPerformed = 'dns.lookup_performed';

    case Health_DependencyStatusChanged = 'health.dependency_status_changed';

    case Queue_JobFailed = 'queue.job_failed';
}
