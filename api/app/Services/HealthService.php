<?php

namespace App\Services;

use App\Data\Health\DependencyHealth;
use App\Data\Health\HealthReport;
use App\Enums\CacheKey;
use App\Enums\Content\SourceHealth;
use App\Enums\Health\Dependency;
use App\Enums\Health\HealthStatus;
use App\Events\Health\DependencyStatusChanged;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Integrations\Netkit\NetkitClient;
use App\Jobs\Health\ProbeDependenciesJob;
use App\Models\ContentSource;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Cache\Repository as Cache;
use Illuminate\Database\DatabaseManager;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Readiness reporting.
 *
 * The public endpoint only reads cached probe results: it never calls internal
 * services itself, so it cannot be used to amplify traffic towards them.
 * Probing happens in {@see ProbeDependenciesJob}, whose
 * heartbeat also proves that the scheduler and queue worker are alive.
 */
final class HealthService
{
    public function __construct(
        private readonly NetkitClient $netkit,
        private readonly Cache $cache,
        private readonly DatabaseManager $database,
    ) {}

    public function report(): HealthReport
    {
        try {
            $database = DependencyHealth::fromCache(Dependency::Database, $this->cache->get($this->dependencyKey(Dependency::Database)));
            $netkit = DependencyHealth::fromCache(Dependency::Netkit, $this->cache->get($this->dependencyKey(Dependency::Netkit)));
            $content = DependencyHealth::fromCache(Dependency::Content, $this->cache->get($this->dependencyKey(Dependency::Content)));
            $heartbeat = $this->cache->get(CacheKey::HealthHeartbeat->key());
        } catch (Throwable $e) {
            Log::error('health.cache_unavailable', ['reason' => $e->getMessage()]);

            return HealthReport::fromDependencies([
                new DependencyHealth(Dependency::Cache, HealthStatus::Down),
                new DependencyHealth(Dependency::Database, HealthStatus::Unknown),
                new DependencyHealth(Dependency::Netkit, HealthStatus::Unknown),
                new DependencyHealth(Dependency::Queue, HealthStatus::Unknown),
                new DependencyHealth(Dependency::Content, HealthStatus::Unknown),
            ]);
        }

        return HealthReport::fromDependencies([
            new DependencyHealth(Dependency::Cache, HealthStatus::Up),
            $database,
            $netkit,
            $this->queueHealth($heartbeat),
            $content,
        ]);
    }

    /**
     * Probes internal dependencies, stores the results and records a heartbeat.
     */
    public function probe(): void
    {
        $now = CarbonImmutable::now();

        $this->setDependencyHealth($this->probeDatabase($now));
        $this->setDependencyHealth($this->probeNetkit($now));
        $this->setDependencyHealth($this->probeContent($now));

        $this->cache->forever(CacheKey::HealthHeartbeat->key(), $now->toIso8601String());
    }

    /**
     * Stores a probe result and dispatches an event when the status changed.
     */
    public function setDependencyHealth(DependencyHealth $health): DependencyHealth
    {
        $key = $this->dependencyKey($health->dependency);
        $old = DependencyHealth::fromCache($health->dependency, $this->cache->get($key));

        // Results expire so a stalled probe degrades to "unknown" instead of reporting stale data.
        $this->cache->put($key, $health->toCache(), $this->heartbeatMaxAge());

        if ($old->status !== $health->status) {
            event(new DependencyStatusChanged($health->dependency, $old->status, $health->status));
        }

        return $health;
    }

    private function probeDatabase(CarbonImmutable $now): DependencyHealth
    {
        $startedAt = hrtime(true);

        try {
            $this->database->connection()->select('select 1');
        } catch (Throwable $e) {
            Log::warning('database.unreachable', ['reason' => $e->getMessage()]);

            return new DependencyHealth(Dependency::Database, HealthStatus::Down, checkedAt: $now);
        }

        return new DependencyHealth(Dependency::Database, HealthStatus::Up, (int) round((hrtime(true) - $startedAt) / 1e6), $now);
    }

    /**
     * Content collection is healthy while most enabled sources work: one source down is normal and handled by its own
     * backoff, more than half down means something shared (netkit, the network) is wrong. With ingestion off, or no
     * sources, there is nothing to be unhealthy about.
     */
    private function probeContent(CarbonImmutable $now): DependencyHealth
    {
        try {
            $total = ContentSource::query()->where('enabled', true)->count();
            $failing = ContentSource::query()->where('enabled', true)->where('health', SourceHealth::Failing->value)->count();
        } catch (Throwable $e) {
            Log::warning('content.health_unavailable', ['reason' => $e::class]);

            return new DependencyHealth(Dependency::Content, HealthStatus::Unknown, checkedAt: $now);
        }

        $working = !config('helpmedev.content.ingestion_enabled') || $total === 0 || $failing * 2 <= $total;

        return new DependencyHealth(Dependency::Content, $working ? HealthStatus::Up : HealthStatus::Degraded, checkedAt: $now);
    }

    private function probeNetkit(CarbonImmutable $now): DependencyHealth
    {
        try {
            $latency = $this->netkit->ping();
        } catch (NetkitUnavailableException) {
            return new DependencyHealth(Dependency::Netkit, HealthStatus::Down, checkedAt: $now);
        }

        return new DependencyHealth(Dependency::Netkit, HealthStatus::Up, $latency, $now);
    }

    private function queueHealth(mixed $heartbeat): DependencyHealth
    {
        if (!is_string($heartbeat)) {
            return new DependencyHealth(Dependency::Queue, HealthStatus::Unknown);
        }

        $checkedAt = CarbonImmutable::parse($heartbeat);
        $isFresh = $checkedAt->diffInSeconds(CarbonImmutable::now(), absolute: true) <= $this->heartbeatMaxAge();

        return new DependencyHealth(
            dependency: Dependency::Queue,
            status: $isFresh ? HealthStatus::Up : HealthStatus::Down,
            checkedAt: $checkedAt,
        );
    }

    private function dependencyKey(Dependency $dependency): string
    {
        return CacheKey::HealthDependency->key($dependency->value);
    }

    private function heartbeatMaxAge(): int
    {
        return (int) config('helpmedev.health.heartbeat_max_age');
    }
}
