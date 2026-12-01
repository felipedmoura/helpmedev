<?php

use App\Data\Content\FetchBatch;
use App\Enums\Content\ConnectorType;
use App\Enums\Content\ContentKind;
use App\Enums\Content\ContentStatus;
use App\Enums\Content\IngestionErrorCode;
use App\Enums\Content\RejectionReason;
use App\Enums\Content\RunOutcome;
use App\Enums\Content\SourceHealth;
use App\Events\Content\ContentSourceHealthChanged;
use App\Events\Content\IngestionRunCompleted;
use App\Models\ContentItem;
use App\Models\ContentMention;
use App\Models\ContentSource;
use App\Models\IngestionRun;
use App\Services\Content\Connectors\Connector;
use App\Services\Content\Connectors\RssConnector;
use App\Services\Content\Connectors\SourceHttp;
use App\Services\Content\IngestionService;
use Carbon\CarbonInterface;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

const FEED = 'https://blog.example.org/feed.xml';

beforeEach(function () {
    $this->travelTo('2026-12-01 12:00:00');
    config(['helpmedev.content.fetch_max_attempts' => 1, 'helpmedev.content.max_items_per_run' => 100]);
    Event::fake([IngestionRunCompleted::class, ContentSourceHealthChanged::class]);
});

/** Minutes from now until the moment, negative when it is in the past. */
function minutesUntil(?CarbonInterface $moment): ?float
{
    return $moment === null ? null : now()->diffInMinutes($moment);
}

function ingest(ContentSource $source): IngestionRun
{
    return app(IngestionService::class)->run($source);
}

/** @return array<string, mixed> */
function laravelPost(array $overrides = []): array
{
    return [
        'title' => 'Laravel 13.44 adds queue improvements',
        'link' => 'https://blog.example.org/posts/laravel-13-44',
        'description' => 'Workers now retry failed jobs with exponential backoff.',
        'categories' => ['laravel'],
        ...$overrides,
    ];
}

// ------------------------------------------------------------------ the pipeline, end to end

it('discovers, classifies, scores and publishes new items, and records the run', function () {
    fakeSources([FEED => rssXml([laravelPost()])]);
    $source = rssSource();

    $run = ingest($source);
    $item = ContentItem::query()->sole();

    expect($run->outcome)->toBe(RunOutcome::Success)
        ->and([$run->fetched, $run->created, $run->merged_duplicates, $run->rejected, $run->quarantined])->toBe([1, 1, 0, 0, 0])
        ->and($run->error_code)->toBeNull()
        ->and($run->finished_at)->not->toBeNull()
        ->and($item->status)->toBe(ContentStatus::Published)
        ->and($item->kind)->toBe(ContentKind::Article)
        ->and($item->url)->toBe('https://blog.example.org/posts/laravel-13-44')
        ->and($item->summary)->toBe('Workers now retry failed jobs with exponential backoff.')
        ->and($item->published_at?->toIso8601String())->toBe('2026-11-30T10:00:00+00:00')
        ->and($item->topics)->toContain('frameworks', 'backend')
        ->and($item->technologies)->toBe(['laravel'])
        ->and($item->classification)->toHaveKeys(['frameworks', 'backend'])
        ->and($item->quality_score)->toBeBetween(0.4, 1.0)
        ->and($item->score_breakdown)->toHaveKeys(['reliability', 'completeness', 'engagement', 'topic_confidence', 'cross_source', 'total'])
        ->and($item->primary_source_id)->toBe($source->id)
        ->and($item->mentions)->toHaveCount(1)
        ->and($item->mentions[0]->external_id)->toBe('https://blog.example.org/posts/laravel-13-44');

    Event::assertDispatched(IngestionRunCompleted::class, fn (IngestionRunCompleted $event) => $event->sourceSlug === $source->slug && $event->run->is($run));
});

it('moves the source to healthy and schedules the next run one interval later', function () {
    fakeSources([FEED => rssXml([laravelPost()])]);
    $source = rssSource(attributes: ['interval_minutes' => 120, 'consecutive_failures' => 2, 'health' => SourceHealth::Degraded, 'last_error_code' => IngestionErrorCode::SourceUnavailable]);

    ingest($source);
    $source->refresh();

    expect($source->health)->toBe(SourceHealth::Healthy)
        ->and($source->consecutive_failures)->toBe(0)
        ->and($source->last_error_code)->toBeNull()
        ->and($source->last_success_at?->toDateTimeString())->toBe('2026-12-01 12:00:00')
        ->and($source->last_attempt_at?->toDateTimeString())->toBe('2026-12-01 12:00:00')
        // 120 minutes ±10%.
        ->and(minutesUntil($source->next_run_at))->toBeBetween(107, 133);

    Event::assertDispatched(ContentSourceHealthChanged::class, fn (ContentSourceHealthChanged $event) => $event->old === SourceHealth::Degraded && $event->new === SourceHealth::Healthy);
});

it('treats a repeated item as a sighting, not a new item', function () {
    fakeSources([FEED => rssXml([laravelPost()])]);
    $source = rssSource();

    ingest($source);
    $second = ingest($source);

    expect($second->created)->toBe(0)
        ->and($second->merged_duplicates)->toBe(1)
        ->and(ContentItem::query()->count())->toBe(1)
        ->and(ContentMention::query()->count())->toBe(1);
});

it('keeps one item for the same story on two sources and rewards it with a better score', function () {
    $other = 'https://news.example.net/feed.xml';
    fakeSources([
        FEED => rssXml([laravelPost()]),
        $other => rssXml([laravelPost(['link' => 'https://www.blog.example.org/posts/laravel-13-44/?utm_source=rss', 'guid' => 'other-guid-1'])]),
    ]);

    $first = rssSource();
    $second = rssSource($other);

    ingest($first);
    $before = ContentItem::query()->sole()->quality_score;
    $run = ingest($second);
    $item = ContentItem::query()->sole();

    expect($run->created)->toBe(0)
        ->and($run->merged_duplicates)->toBe(1)
        ->and($item->mentions)->toHaveCount(2)
        ->and($item->primary_source_id)->toBe($first->id)
        ->and($item->quality_score)->toBeGreaterThan($before)
        ->and($item->score_breakdown['cross_source'])->toBe(0.5);
});

it('recognizes a reworded headline of a story it already has', function () {
    $other = 'https://news.example.net/feed.xml';
    fakeSources([
        FEED => rssXml([laravelPost(['title' => 'Postgres 18 adds asynchronous I/O to the storage layer', 'link' => 'https://blog.example.org/pg18', 'categories' => ['postgresql']])]),
        $other => rssXml([laravelPost(['title' => 'Postgres 18 adds asynchronous I/O in the storage layer', 'link' => 'https://news.example.net/postgres-18-aio', 'categories' => ['postgresql']])]),
    ]);

    ingest(rssSource());
    $run = ingest(rssSource($other));

    expect($run->merged_duplicates)->toBe(1)->and(ContentItem::query()->count())->toBe(1);
});

it('updates engagement figures when the same source reports them again, without rewriting the item', function () {
    $hn = ContentSource::factory()->create(['connector' => ConnectorType::HackerNews, 'config' => ['min_points' => 10], 'reliability' => 65, 'default_topics' => ['developer_tools']]);
    $hit = fn (int $points) => (string) json_encode(['hits' => [['objectID' => '77', 'title' => 'A new Rust linter for CI pipelines', 'url' => 'https://example.com/linter', 'points' => $points, 'num_comments' => 20, 'author' => 'x', 'created_at' => '2026-11-30T10:00:00Z']]]);

    fakeSources(['https://hn.algolia.com/api/v1/search' => $hit(100)]);
    ingest($hn);
    $first = ContentItem::query()->sole();

    fakeSources(['https://hn.algolia.com/api/v1/search' => $hit(900)]);
    $run = ingest($hn);
    $second = ContentItem::query()->sole();

    expect($run->merged_duplicates)->toBe(1)
        ->and($second->id)->toBe($first->id)
        ->and($second->title)->toBe($first->title)
        ->and($second->quality_score)->toBeGreaterThan($first->quality_score)
        ->and($second->mentions->sole()->metrics)->toBe(['points' => 900, 'comments' => 20])
        ->and($second->mentions->sole()->url)->toBe('https://news.ycombinator.com/item?id=77');
});

// ------------------------------------------------------------------ publication policy

it('rejects what is not about software and remembers it, so it is not judged again', function () {
    fakeSources([FEED => rssXml([['title' => 'Why I stopped baking sourdough', 'link' => 'https://blog.example.org/bread', 'description' => 'A story about flour.']])]);
    $source = rssSource();

    $first = ingest($source);
    $item = ContentItem::query()->sole();
    $second = ingest($source);

    expect($first->rejected)->toBe(1)
        ->and($first->created)->toBe(1)
        ->and($item->status)->toBe(ContentStatus::Rejected)
        ->and($item->rejection_reason)->toBe(RejectionReason::OffTopic)
        ->and($second->merged_duplicates)->toBe(1)
        ->and(ContentItem::query()->published()->count())->toBe(0);
});

it('holds items of a source that does not auto-publish', function () {
    fakeSources([FEED => rssXml([laravelPost()])]);

    $run = ingest(rssSource(attributes: ['auto_publish' => false]));

    expect($run->quarantined)->toBe(1)->and(ContentItem::query()->sole()->status)->toBe(ContentStatus::Quarantined);
});

it('holds undated releases and never invents their date', function () {
    $source = ContentSource::factory()->create(['connector' => ConnectorType::Rss, 'config' => ['feed_url' => FEED, 'kind' => 'release'], 'reliability' => 90]);
    fakeSources([FEED => rssXml([laravelPost(['title' => 'Laravel v99.0.0', 'date' => null, 'link' => 'https://blog.example.org/releases/99'])])]);

    $run = ingest($source);
    $item = ContentItem::query()->sole();

    expect($run->quarantined)->toBe(1)
        ->and($item->status)->toBe(ContentStatus::Quarantined)
        ->and($item->published_at)->toBeNull()
        ->and($item->discovered_at->toDateTimeString())->toBe('2026-12-01 12:00:00');
});

it('drops a date in the future instead of trusting it', function () {
    fakeSources([FEED => rssXml([laravelPost(['date' => 'Fri, 01 Jan 2027 00:00:00 +0000'])])]);

    ingest(rssSource());

    expect(ContentItem::query()->sole()->published_at)->toBeNull();
});

it('stores only plain text, whatever the source sent', function () {
    fakeSources([FEED => rssXml([laravelPost([
        'title' => 'Laravel <script>alert(1)</script>&amp; friends',
        'description' => '<p>Safe <img src=x onerror=alert(1)>text</p><iframe src="https://evil.test"></iframe>',
    ])])]);

    ingest(rssSource());
    $item = ContentItem::query()->sole();

    expect($item->title)->toBe('Laravel & friends')
        ->and($item->summary)->toBe('Safe text')
        ->and($item->title.$item->summary)->not->toContain('<', '>', 'script', 'iframe');
});

it('rejects items without a usable address or title, and counts them', function () {
    fakeSources([FEED => rssXml([
        laravelPost(['link' => 'javascript:alert(1)', 'guid' => 'a']),
        laravelPost(['link' => 'http://127.0.0.1/admin', 'guid' => 'b']),
        laravelPost(['title' => '<b></b>', 'link' => 'https://blog.example.org/empty', 'guid' => 'c']),
        laravelPost(['link' => 'https://blog.example.org/ok', 'guid' => 'd']),
    ])]);

    $run = ingest(rssSource());

    expect($run->fetched)->toBe(4)
        ->and($run->rejected)->toBe(3)
        ->and($run->created)->toBe(1)
        ->and(ContentItem::query()->count())->toBe(1)
        ->and(ContentItem::query()->sole()->url)->toBe('https://blog.example.org/ok');
});

it('reads no more than the configured number of items per run', function () {
    config(['helpmedev.content.max_items_per_run' => 2]);
    fakeSources([FEED => rssXml(array_map(fn (int $n) => laravelPost(['title' => "Laravel release {$n} is out", 'link' => "https://blog.example.org/{$n}", 'date' => "Mon, 30 Nov 2026 1{$n}:00:00 +0000"]), range(0, 5)))]);

    $run = ingest(rssSource());

    expect($run->fetched)->toBe(2)->and(ContentItem::query()->count())->toBe(2);
});

// ------------------------------------------------------------------ failure, isolation and backoff

it('records a failure on that source only and backs it off', function () {
    fakeSources([FEED => [['error' => ['code' => 'source_unavailable', 'message' => 'timeout']], 502]]);
    $source = rssSource(attributes: ['interval_minutes' => 60]);

    $run = ingest($source);
    $source->refresh();

    expect($run->outcome)->toBe(RunOutcome::Failed)
        ->and($run->error_code)->toBe(IngestionErrorCode::SourceUnavailable)
        ->and($run->fetched)->toBe(0)
        ->and($source->health)->toBe(SourceHealth::Degraded)
        ->and($source->consecutive_failures)->toBe(1)
        ->and($source->last_error_code)->toBe(IngestionErrorCode::SourceUnavailable)
        ->and($source->last_success_at)->toBeNull()
        ->and(minutesUntil($source->next_run_at))->toBe(60.0);

    Event::assertDispatched(ContentSourceHealthChanged::class, fn (ContentSourceHealthChanged $event) => $event->old === SourceHealth::Unknown && $event->new === SourceHealth::Degraded);
});

it('doubles the wait with each consecutive failure up to a day, and fails the source after three', function () {
    fakeSources([FEED => [['error' => ['code' => 'source_unavailable', 'message' => 'timeout']], 502]]);
    $source = rssSource(attributes: ['interval_minutes' => 120]);

    $expected = [[SourceHealth::Degraded, 120], [SourceHealth::Degraded, 240], [SourceHealth::Failing, 480], [SourceHealth::Failing, 960], [SourceHealth::Failing, 1440], [SourceHealth::Failing, 1440]];

    foreach ($expected as [$health, $minutes]) {
        ingest($source);
        $source->refresh();

        expect($source->health)->toBe($health)->and(minutesUntil($source->next_run_at))->toBe((float) $minutes);
    }

    Event::assertDispatchedTimes(ContentSourceHealthChanged::class, 2);
});

it('recovers fully after one good run', function () {
    $source = rssSource(attributes: ['consecutive_failures' => 5, 'health' => SourceHealth::Failing]);
    fakeSources([FEED => rssXml([laravelPost()])]);

    ingest($source);

    expect($source->refresh()->health)->toBe(SourceHealth::Healthy)->and($source->consecutive_failures)->toBe(0);
});

it('waits at least as long as a rate-limited source asked', function () {
    fakeSources([FEED => [[...netkitFetchPayload(429, ''), 'retry_after' => 7200], 200]]);
    $source = rssSource(attributes: ['interval_minutes' => 30]);

    $run = ingest($source);

    expect($run->error_code)->toBe(IngestionErrorCode::RateLimited)
        ->and(minutesUntil($source->refresh()->next_run_at))->toBe(120.0);
});

it('reports netkit being down as such', function () {
    Http::swap(new Factory);
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/fetch' => Http::response(['error' => ['code' => 'not_found']], 404)]);

    $run = ingest(rssSource());

    expect($run->outcome)->toBe(RunOutcome::Failed)->and($run->error_code)->toBe(IngestionErrorCode::NetkitUnavailable);
});

it('records a source that answers nonsense as an invalid payload', function () {
    fakeSources([FEED => '<html><body>Maintenance</body></html>']);

    $run = ingest(rssSource());

    expect($run->error_code)->toBe(IngestionErrorCode::InvalidPayload)->and(ContentItem::query()->count())->toBe(0);
});

it('counts a 304 as a success that fetched nothing and keeps the cursor', function () {
    $source = rssSource(attributes: ['cursor' => ['etag' => '"v1"']]);
    fakeSources([FEED => [[...netkitFetchPayload(304, ''), 'etag' => '"v1"'], 200]]);

    $run = ingest($source);
    $source->refresh();

    expect($run->outcome)->toBe(RunOutcome::NotModified)
        ->and($run->fetched)->toBe(0)
        ->and($source->cursor)->toBe(['etag' => '"v1"'])
        ->and($source->health)->toBe(SourceHealth::Healthy)
        ->and($source->last_success_at)->not->toBeNull();
});

it('stores the new cursor after a success and keeps the old one after a failure', function () {
    $source = rssSource(attributes: ['cursor' => ['etag' => '"old"']]);

    fakeSources([FEED => [[...netkitFetchPayload(200, rssXml([laravelPost()])), 'etag' => '"new"', 'last_modified' => null], 200]]);
    ingest($source);

    expect($source->refresh()->cursor)->toBe(['etag' => '"new"']);

    fakeSources([FEED => [['error' => ['code' => 'source_unavailable', 'message' => 'timeout']], 502]]);
    ingest($source);

    expect($source->refresh()->cursor)->toBe(['etag' => '"new"']);
});

it('pushes the next run back when the source is nearly out of quota', function () {
    $source = rssSource(attributes: ['interval_minutes' => 100]);
    fakeSources([FEED => [[...netkitFetchPayload(200, rssXml([laravelPost()])), 'rate_limit_remaining' => 1], 200]]);

    ingest($source);

    expect(minutesUntil($source->refresh()->next_run_at))->toBeBetween(180, 220);
});

it('never throws, whatever a connector does', function () {
    app()->bind(RssConnector::class, fn () => new class implements Connector
    {
        public function type(): ConnectorType
        {
            return ConnectorType::Rss;
        }

        public static function configRules(): array
        {
            return [];
        }

        public function allowedHosts(ContentSource $source): array
        {
            return ['blog.example.org'];
        }

        public function fetch(ContentSource $source, SourceHttp $http): FetchBatch
        {
            throw new LogicException('secret payload fragment: token=abc123');
        }
    });

    $source = rssSource();
    $run = ingest($source);

    expect($run->outcome)->toBe(RunOutcome::Failed)
        ->and($run->error_code)->toBe(IngestionErrorCode::Unexpected)
        ->and($source->refresh()->health)->toBe(SourceHealth::Degraded)
        ->and(json_encode($run->toArray()))->not->toContain('abc123');
});

it('keeps going when one item breaks, and counts it', function () {
    fakeSources([FEED => rssXml([laravelPost(['guid' => 'a', 'link' => 'https://blog.example.org/a']), laravelPost(['title' => 'Docker 30 ships new builder', 'guid' => 'b', 'link' => 'https://blog.example.org/b'])])]);

    // The first insert fails; the second must still go through.
    $failures = 0;
    ContentItem::creating(function () use (&$failures) {
        if ($failures++ === 0) {
            throw new RuntimeException('disk full at /var/lib');
        }
    });

    $run = ingest(rssSource());

    expect($run->outcome)->toBe(RunOutcome::Success)
        ->and($run->rejected)->toBe(1)
        ->and($run->created)->toBe(1)
        ->and(ContentItem::query()->count())->toBe(1);

    ContentItem::flushEventListeners();
});

it('lets one failing source leave the others untouched', function () {
    $broken = rssSource('https://down.example.org/feed.xml');
    $healthy = rssSource();

    fakeSources([
        'https://down.example.org/feed.xml' => [['error' => ['code' => 'source_unavailable', 'message' => 'connect_failed']], 502],
        FEED => rssXml([laravelPost()]),
    ]);

    $runs = [ingest($broken), ingest($healthy)];

    expect($runs[0]->outcome)->toBe(RunOutcome::Failed)
        ->and($runs[1]->outcome)->toBe(RunOutcome::Success)
        ->and($healthy->refresh()->health)->toBe(SourceHealth::Healthy)
        ->and(ContentItem::query()->published()->count())->toBe(1);
});
