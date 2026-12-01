<?php

namespace App\Events\Content;

use App\Models\IngestionRun;

/**
 * One synchronization finished, successfully or not. Carries counters only: individual items never produce events,
 * which would flood the audit log.
 */
final readonly class IngestionRunCompleted
{
    public function __construct(
        public IngestionRun $run,
        public string $sourceSlug,
    ) {}
}
