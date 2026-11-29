<?php

namespace App\Events\Roadmap;

use App\Data\Roadmap\SyncReport;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;

final readonly class RoadmapSynced implements ShouldDispatchAfterCommit
{
    public function __construct(
        public SyncReport $report,
    ) {}
}
