<?php

namespace App\Jobs\Content;

use App\Enums\Queue;
use App\Services\Content\ContentMaintenanceService;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Daily retention (routes/console.php).
 */
final class PruneContentJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 300;

    public int $uniqueFor = 3600;

    public function __construct()
    {
        $this->onQueue(Queue::Default->value);
    }

    public function handle(ContentMaintenanceService $maintenance): void
    {
        $maintenance->prune();
    }
}
