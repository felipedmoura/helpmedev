<?php

use App\Enums\CacheKey;
use App\Events\Health\DependencyStatusChanged;
use App\Jobs\Health\ProbeDependenciesJob;
use Illuminate\Contracts\Cache\Repository;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;

it('reports degraded before the first probe ran', function () {
    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('data.status', 'degraded')
        ->assertJsonPath('data.dependencies.0', ['name' => 'cache', 'status' => 'up', 'latency_ms' => null, 'checked_at' => null])
        ->assertJsonPath('data.dependencies.1.status', 'unknown')
        ->assertJsonPath('data.dependencies.2.status', 'unknown')
        ->assertJsonPath('data.dependencies.3.status', 'unknown');
});

it('reports up once the probe job succeeded', function () {
    fakeNetkit();

    ProbeDependenciesJob::dispatchSync();

    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertJsonPath('data.status', 'up')
        ->assertJsonPath('data.dependencies.1.name', 'database')
        ->assertJsonPath('data.dependencies.1.status', 'up')
        ->assertJsonPath('data.dependencies.2.name', 'netkit')
        ->assertJsonPath('data.dependencies.2.status', 'up')
        ->assertJsonPath('data.dependencies.3.name', 'queue')
        ->assertJsonPath('data.dependencies.3.status', 'up')
        ->assertJsonPath('data.dependencies.4.name', 'content')
        ->assertJsonPath('data.dependencies.4.status', 'up');
});

it('reports degraded when netkit is unreachable', function () {
    Http::fake(['netkit.test/*' => Http::failedConnection()]);

    ProbeDependenciesJob::dispatchSync();

    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertJsonPath('data.status', 'degraded')
        ->assertJsonPath('data.dependencies.2.status', 'down');
});

it('reports the queue as down when the heartbeat is stale', function () {
    fakeNetkit();
    ProbeDependenciesJob::dispatchSync();

    $this->travel(config('helpmedev.health.heartbeat_max_age') + 1)->seconds();

    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertJsonPath('data.status', 'degraded')
        ->assertJsonPath('data.dependencies.3.status', 'down');
});

it('answers 503 when the cache is unavailable', function () {
    $store = Mockery::mock(Repository::class);
    $store->shouldReceive('get')->andThrow(new RuntimeException('Connection refused'));
    $this->app->instance(Repository::class, $store);

    $this->getJson('/api/v1/health')
        ->assertServiceUnavailable()
        ->assertJsonPath('data.status', 'down')
        ->assertJsonPath('data.dependencies.0.status', 'down');
});

it('reports degraded when the database is unreachable', function () {
    fakeNetkit();
    config(['database.connections.pgsql.host' => 'unreachable.invalid', 'database.connections.pgsql.connect_timeout' => 1]);
    DB::purge('pgsql');

    ProbeDependenciesJob::dispatchSync();

    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertJsonPath('data.status', 'degraded')
        ->assertJsonPath('data.dependencies.1.status', 'down');
});

it('dispatches a status change event only when the status changes', function () {
    Event::fake([DependencyStatusChanged::class]);
    fakeNetkit();

    ProbeDependenciesJob::dispatchSync();
    ProbeDependenciesJob::dispatchSync();

    // database, netkit and content each go from unknown to up once; the second probe changes nothing.
    Event::assertDispatchedTimes(DependencyStatusChanged::class, 3);
    Event::assertDispatched(fn (DependencyStatusChanged $event) => $event->dependency->value === 'netkit' && $event->old->value === 'unknown' && $event->new->value === 'up');
    expect(Cache::get(CacheKey::HealthHeartbeat->key()))->toBeString();
});
