<?php

use App\Enums\Content\ContentStatus;
use App\Enums\Queue;
use App\Jobs\Content\DispatchDueSourcesJob;
use App\Jobs\Content\IngestSourceJob;
use App\Jobs\Content\PruneContentJob;
use App\Models\ContentItem;
use App\Models\ContentSource;
use App\Models\IngestionRun;
use App\Services\Content\ContentMaintenanceService;
use App\Services\Content\IngestionService;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue as QueueFacade;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->travelTo('2026-12-01 12:00:00');
    config(['helpmedev.content.ingestion_enabled' => true, 'helpmedev.content.fetch_max_attempts' => 1]);
});

it('queues exactly the enabled sources that are due, on the ingestion queue', function () {
    QueueFacade::fake();

    $neverRun = ContentSource::factory()->create(['next_run_at' => null]);
    $due = ContentSource::factory()->create(['next_run_at' => now()->subMinute()]);
    ContentSource::factory()->create(['next_run_at' => now()->addMinutes(10)]);
    ContentSource::factory()->disabled()->create(['next_run_at' => null]);

    (new DispatchDueSourcesJob)->handle();

    QueueFacade::assertPushedOn(Queue::Ingestion->value, IngestSourceJob::class, fn (IngestSourceJob $job) => in_array($job->sourceId, [$neverRun->id, $due->id], true));
    QueueFacade::assertPushed(IngestSourceJob::class, 2);
});

it('does nothing when ingestion is switched off', function () {
    QueueFacade::fake();
    config(['helpmedev.content.ingestion_enabled' => false]);
    ContentSource::factory()->create();

    (new DispatchDueSourcesJob)->handle();

    QueueFacade::assertNothingPushed();
});

it('spreads the start of sources queued together', function () {
    QueueFacade::fake();
    ContentSource::factory()->count(3)->create(['next_run_at' => null]);

    (new DispatchDueSourcesJob)->handle();

    $delays = collect(QueueFacade::pushedJobs()[IngestSourceJob::class])->map(fn (array $entry) => $entry['job']->delay)->map(fn ($delay) => now()->diffInSeconds($delay))->sort()->values()->all();

    expect($delays)->toBe([0.0, 3.0, 6.0]);
});

it('is unique per source, so a slow source cannot pile up copies of itself', function () {
    $job = new IngestSourceJob('source-1');

    expect($job)->toBeInstanceOf(ShouldBeUnique::class)
        ->and($job->uniqueId())->toBe('source-1')
        ->and((new IngestSourceJob('source-2'))->uniqueId())->not->toBe($job->uniqueId())
        ->and($job->tries)->toBe(1)
        ->and($job->queue)->toBe(Queue::Ingestion->value);
});

it('runs the source it was queued for, and skips one disabled or deleted since', function () {
    fakeSources(['https://blog.example.org/feed.xml' => rssXml([['title' => 'Laravel 13 queue news', 'link' => 'https://blog.example.org/a', 'categories' => ['laravel']]])]);
    $source = rssSource();
    $disabled = rssSource('https://other.example.org/feed.xml', ['enabled' => false]);

    (new IngestSourceJob($disabled->id))->handle(app(IngestionService::class));
    (new IngestSourceJob('00000000-0000-7000-8000-000000000000'))->handle(app(IngestionService::class));

    expect(IngestionRun::query()->count())->toBe(0);

    (new IngestSourceJob($source->id))->handle(app(IngestionService::class));

    expect(IngestionRun::query()->count())->toBe(1)->and(ContentItem::query()->published()->count())->toBe(1);
});

it('prunes through the job', function () {
    ContentItem::factory()->create(['published_at' => now()->subDays(200)]);

    (new PruneContentJob)->handle(app(ContentMaintenanceService::class));

    expect(ContentItem::query()->sole()->status)->toBe(ContentStatus::Archived);
});

it('is scheduled: sources every five minutes, retention daily', function () {
    $events = collect(app(Schedule::class)->events());
    $find = fn (string $job) => $events->first(fn ($event) => str_contains((string) $event->description, $job) || str_contains((string) $event->getSummaryForDisplay(), $job));

    expect($find('DispatchDueSourcesJob')?->expression)->toBe('*/5 * * * *')
        ->and($find('PruneContentJob')?->expression)->toBe('30 3 * * *');
});
