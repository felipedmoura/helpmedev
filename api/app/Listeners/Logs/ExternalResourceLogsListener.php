<?php

namespace App\Listeners\Logs;

use App\Enums\Log\LogAction;
use App\Events\ExternalResource\ExternalResourceCreated;
use App\Events\ExternalResource\ExternalResourceDeleted;
use App\Events\ExternalResource\ExternalResourceUpdated;
use App\Services\AuditLogService;

final class ExternalResourceLogsListener
{
    public function __construct(
        private readonly AuditLogService $audit,
    ) {}

    public function handleCreated(ExternalResourceCreated $event): void
    {
        $this->audit->record(LogAction::ExternalResource_Created, [
            'slug' => $event->resource->slug,
            'kind' => $event->resource->kind->value,
        ]);
    }

    public function handleUpdated(ExternalResourceUpdated $event): void
    {
        $this->audit->record(LogAction::ExternalResource_Updated, [
            'slug' => $event->resource->slug,
            'changed' => $event->changed,
        ]);
    }

    public function handleDeleted(ExternalResourceDeleted $event): void
    {
        $this->audit->record(LogAction::ExternalResource_Deleted, [
            'slug' => $event->resource->slug,
        ]);
    }
}
