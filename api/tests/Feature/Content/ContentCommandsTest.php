<?php

use App\Data\Content\OperationsReport;
use App\Enums\Content\ContentStatus;
use App\Enums\Content\IngestionErrorCode;
use App\Enums\Content\RunOutcome;
use App\Enums\Content\SourceHealth;
use App\Jobs\Content\IngestSourceJob;
use App\Models\ContentItem;
use App\Models\ContentSource;
use App\Models\IngestionRun;
use App\Services\Content\ContentOperationsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Queue as QueueFacade;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->travelTo('2026-12-01 12:00:00');
    config(['helpmedev.content.fetch_max_attempts' => 1]);
});

// ------------------------------------------------------------------ content:sources-sync

it('syncs the shipped sources and is idempotent', function () {
    $this->artisan('content:sources-sync')->expectsOutputToContain('35 created')->assertSuccessful();
    $this->artisan('content:sources-sync')->expectsOutputToContain('0 created, 0 updated, 35 unchanged')->assertSuccessful();
});

it('fails clearly, naming each problem, on an invalid sources file', function () {
    $path = tempnam(sys_get_temp_dir(), 'sources');
    file_put_contents($path, json_encode([['slug' => 'broken', 'connector' => 'rss', 'name' => 'x', 'homepage_url' => 'https://x.example.org', 'config' => [], 'reliability' => 80, 'interval_minutes' => 60]]));

    $this->artisan('content:sources-sync', ['--path' => $path])->expectsOutputToContain('[broken]')->assertFailed();

    expect(ContentSource::query()->count())->toBe(0);

    unlink($path);
});

// ------------------------------------------------------------------ content:status

it('reports what the sources and the last 24 hours of runs actually did', function () {
    $healthy = ContentSource::factory()->create(['slug' => 'good-blog', 'health' => SourceHealth::Healthy, 'last_success_at' => now()->subMinutes(30)]);
    $failing = ContentSource::factory()->failing(4)->create(['slug' => 'bad-blog', 'last_error_code' => IngestionErrorCode::SourceUnavailable]);

    IngestionRun::factory()->create(['source_id' => $healthy->id, 'started_at' => now()->subHours(1), 'fetched' => 10, 'created' => 6, 'merged_duplicates' => 3, 'rejected' => 1, 'quarantined' => 2, 'duration_ms' => 1000]);
    IngestionRun::factory()->create(['source_id' => $healthy->id, 'started_at' => now()->subHours(2), 'fetched' => 4, 'created' => 1, 'merged_duplicates' => 3, 'rejected' => 0, 'quarantined' => 0, 'duration_ms' => 3000]);
    IngestionRun::factory()->create(['source_id' => $failing->id, 'started_at' => now()->subHours(3), 'outcome' => RunOutcome::Failed, 'fetched' => 0, 'created' => 0, 'merged_duplicates' => 0, 'rejected' => 0, 'quarantined' => 0, 'duration_ms' => 200]);
    // Older than 24 hours: not in the window.
    IngestionRun::factory()->create(['source_id' => $healthy->id, 'started_at' => now()->subHours(30), 'fetched' => 99, 'created' => 99]);

    ContentItem::factory()->count(2)->create(['discovered_at' => now()->subHours(5)]);
    ContentItem::factory()->status(ContentStatus::Quarantined)->create(['discovered_at' => now()->subDays(3)]);

    $report = app(ContentOperationsService::class)->report();
    $good = collect($report->sources)->firstWhere('slug', 'good-blog');
    $bad = collect($report->sources)->firstWhere('slug', 'bad-blog');

    expect($report)->toBeInstanceOf(OperationsReport::class)
        ->and([$good->runs, $good->failedRuns, $good->fetched, $good->created, $good->duplicates, $good->rejected, $good->quarantined])->toBe([2, 0, 14, 7, 6, 1, 2])
        ->and($good->p50Ms)->toBe(2000)
        ->and($good->p95Ms)->toBe(2900)
        ->and([$bad->runs, $bad->failedRuns, $bad->health, $bad->lastError])->toBe([1, 1, SourceHealth::Failing, IngestionErrorCode::SourceUnavailable])
        ->and($report->itemsByStatus['published'])->toBe(2)
        ->and($report->itemsByStatus['quarantined'])->toBe(1)
        ->and($report->itemsByStatus['rejected'])->toBe(0)
        ->and($report->discoveredLast24Hours)->toBe(2);
});

it('reports a source that never ran without inventing numbers', function () {
    ContentSource::factory()->create(['slug' => 'new-blog']);

    $row = app(ContentOperationsService::class)->report()->sources[0];

    expect([$row->runs, $row->fetched, $row->p50Ms, $row->p95Ms, $row->lastSuccessAt])->toBe([0, 0, null, null, null]);
});

it('prints the status as a table and as JSON', function () {
    ContentSource::factory()->create(['slug' => 'good-blog']);

    $this->artisan('content:status')->expectsOutputToContain('good-blog')->expectsOutputToContain('Ingestion queue')->assertSuccessful();

    $this->artisan('content:status', ['--json' => true])->expectsOutputToContain('"slug": "good-blog"')->assertSuccessful();
});

// ------------------------------------------------------------------ content:ingest

it('queues sources, or runs them here and reports each one', function () {
    QueueFacade::fake();
    ContentSource::factory()->count(2)->create();
    ContentSource::factory()->disabled()->create();

    $this->artisan('content:ingest')->expectsOutputToContain('Queued 2 source(s)')->assertSuccessful();

    QueueFacade::assertPushed(IngestSourceJob::class, 2);
});

it('runs a source now and prints its result', function () {
    fakeSources(['https://blog.example.org/feed.xml' => rssXml([['title' => 'Laravel 13 queue news', 'link' => 'https://blog.example.org/a', 'categories' => ['laravel']]])]);
    rssSource(attributes: ['slug' => 'my-blog']);

    expect(Artisan::call('content:ingest', ['source' => 'my-blog', '--now' => true]))->toBe(0)
        ->and(Artisan::output())->toContain('my-blog', 'success', 'new 1')
        ->and(ContentItem::query()->published()->count())->toBe(1);
});

it('reports a failing source without failing the whole command while others work', function () {
    fakeSources([
        'https://down.example.org/feed.xml' => [['error' => ['code' => 'source_unavailable', 'message' => 'timeout']], 502],
        'https://blog.example.org/feed.xml' => rssXml([['title' => 'Laravel 13 queue news', 'link' => 'https://blog.example.org/a', 'categories' => ['laravel']]]),
    ]);
    rssSource('https://down.example.org/feed.xml', ['slug' => 'a-down']);
    rssSource(attributes: ['slug' => 'b-up']);

    $this->artisan('content:ingest', ['--now' => true])->expectsOutputToContain('source_unavailable')->assertSuccessful();
});

it('fails when every source fails, or none is known', function () {
    $this->artisan('content:ingest', ['source' => 'ghost'])->expectsOutputToContain('No enabled source [ghost]')->assertFailed();

    fakeSources(['https://blog.example.org/feed.xml' => [['error' => ['code' => 'source_unavailable', 'message' => 'timeout']], 502]]);
    rssSource();

    $this->artisan('content:ingest', ['--now' => true])->assertFailed();
});

// ------------------------------------------------------------------ content:source

it('turns a source on and off and explains that Git has the last word', function () {
    $source = ContentSource::factory()->create(['slug' => 'my-blog']);

    $this->artisan('content:source', ['slug' => 'my-blog', '--disable' => true])->expectsOutputToContain('now disabled')->expectsOutputToContain('content-sources.json')->assertSuccessful();
    expect($source->refresh()->enabled)->toBeFalse();

    $this->artisan('content:source', ['slug' => 'my-blog', '--enable' => true])->expectsOutputToContain('now enabled')->assertSuccessful();
    expect($source->refresh()->enabled)->toBeTrue();
});

it('needs exactly one flag and a known source', function () {
    ContentSource::factory()->create(['slug' => 'my-blog']);

    $this->artisan('content:source', ['slug' => 'my-blog'])->assertFailed();
    $this->artisan('content:source', ['slug' => 'my-blog', '--enable' => true, '--disable' => true])->assertFailed();
    $this->artisan('content:source', ['slug' => 'ghost', '--enable' => true])->expectsOutputToContain('No such source')->assertFailed();
});

// ------------------------------------------------------------------ content:review

it('lists what is held, publishes and rejects by id', function () {
    $held = ContentItem::factory()->status(ContentStatus::Quarantined)->create(['title' => 'A held article about Laravel']);
    $other = ContentItem::factory()->status(ContentStatus::Quarantined)->create();

    Artisan::call('content:review');

    expect(Artisan::output())->toContain($held->id, 'A held article about Laravel', $other->id, 'content:review <id>');

    $this->artisan('content:review', ['id' => $held->id, '--publish' => true])->expectsOutputToContain('now published')->assertSuccessful();
    $this->artisan('content:review', ['id' => $other->id, '--reject' => true])->expectsOutputToContain('now rejected')->assertSuccessful();

    expect($held->fresh()->status)->toBe(ContentStatus::Published)->and($other->fresh()->status)->toBe(ContentStatus::Rejected);

    $this->artisan('content:review')->expectsOutputToContain('Nothing is quarantined')->assertSuccessful();
    $this->artisan('content:review', ['--status' => 'rejected'])->expectsOutputToContain($other->id)->assertSuccessful();
});

it('refuses review of what is not reviewable, a missing item or an unclear decision', function () {
    $public = ContentItem::factory()->create();
    $held = ContentItem::factory()->status(ContentStatus::Quarantined)->create();

    $this->artisan('content:review', ['id' => $public->id, '--reject' => true])->expectsOutputToContain('Only quarantined and rejected')->assertFailed();
    $this->artisan('content:review', ['id' => '00000000-0000-7000-8000-000000000000', '--publish' => true])->expectsOutputToContain('No such item')->assertFailed();
    $this->artisan('content:review', ['id' => $held->id])->expectsOutputToContain('exactly one')->assertFailed();
    $this->artisan('content:review', ['--status' => 'published'])->expectsOutputToContain('--status must be')->assertFailed();

    expect($public->fresh()->status)->toBe(ContentStatus::Published);
});

// ------------------------------------------------------------------ content:prune

it('prunes and says what it did', function () {
    ContentItem::factory()->create(['published_at' => now()->subDays(400)]);

    $this->artisan('content:prune')->expectsOutputToContain('Archived 1 item(s)')->assertSuccessful();
});
