<?php

namespace App\Jobs\Health;

use App\Enums\Queue;
use App\Services\HealthService;
use App\Telemetry\Tracing;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Scheduled every minute (routes/console.php). Running through the queue, not
 * inline in the scheduler, is intentional: its heartbeat proves both the
 * scheduler and a worker are processing jobs.
 */
final class ProbeDependenciesJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 20;

    public int $uniqueFor = 60;

    public function __construct()
    {
        $this->onQueue(Queue::Default->value);
    }

    public function handle(HealthService $service, Tracing $tracing): void
    {
        $tracing->inSpan('health.probe', static function () use ($service): void {
            $service->probe();
        });
    }
}
