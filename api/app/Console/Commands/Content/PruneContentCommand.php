<?php

namespace App\Console\Commands\Content;

use App\Services\Content\ContentMaintenanceService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('content:prune')]
#[Description('Apply content retention: archive old items, forget rejected ones and old runs')]
final class PruneContentCommand extends Command
{
    public function handle(ContentMaintenanceService $maintenance): int
    {
        $report = $maintenance->prune();

        $this->info("Archived {$report->archived} item(s), purged {$report->purgedItems} rejected/failed item(s) and {$report->purgedRuns} run record(s).");

        return self::SUCCESS;
    }
}
