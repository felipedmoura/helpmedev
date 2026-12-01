<?php

use App\Enums\Content\ConnectorType;
use App\Enums\Content\IngestionErrorCode;
use App\Enums\Content\SourceHealth;
use App\Exceptions\Content\InvalidSourceCatalogException;
use App\Models\ContentSource;
use App\Services\Content\ContentSourceService;
use App\Services\Content\SourceCatalog;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

/**
 * @param list<array<string, mixed>> $entries
 */
function sourcesFile(array $entries): string
{
    $path = tempnam(sys_get_temp_dir(), 'sources');
    file_put_contents($path, json_encode($entries));

    return $path;
}

/**
 * @return array<string, mixed>
 */
function sourceEntry(array $overrides = []): array
{
    return [
        'slug' => 'example-blog',
        'connector' => 'rss',
        'name' => 'Example blog',
        'homepage_url' => 'https://blog.example.org/',
        'config' => ['feed_url' => 'https://blog.example.org/feed.xml', 'tags' => ['php'], 'kind' => 'article'],
        'reliability' => 80,
        'interval_minutes' => 120,
        ...$overrides,
    ];
}

// ------------------------------------------------------------------ the shipped file

it('ships a valid sources file whose every source uses a known connector and config', function () {
    $entries = app(SourceCatalog::class)->load(database_path('data/content-sources.json'));

    expect($entries)->not->toBeEmpty();

    foreach ($entries as $entry) {
        expect($entry->connector)->toBeInstanceOf(ConnectorType::class)
            ->and($entry->homepageUrl)->toStartWith('https://')
            ->and($entry->intervalMinutes)->toBeGreaterThanOrEqual(5);
    }

    expect(collect($entries)->pluck('connector')->unique()->count())->toBe(count(ConnectorType::cases()), 'every connector has at least one source');
});

it('syncs the shipped file once and then finds nothing to change', function () {
    $entries = app(SourceCatalog::class)->load(database_path('data/content-sources.json'));
    $service = app(ContentSourceService::class);

    $first = $service->sync($entries);
    $second = $service->sync($entries);

    expect($first->created)->toBe(count($entries))
        ->and($second->created)->toBe(0)
        ->and($second->updated)->toBe(0)
        ->and($second->unchanged)->toBe(count($entries))
        ->and(ContentSource::query()->count())->toBe(count($entries));
});

// ------------------------------------------------------------------ validation

it('reports every problem of every entry at once', function () {
    $path = sourcesFile([
        sourceEntry(['slug' => 'Bad Slug', 'reliability' => 150]),
        sourceEntry(['slug' => 'no-feed', 'config' => []]),
        sourceEntry(['slug' => 'typo', 'config' => ['feed_url' => 'https://blog.example.org/feed.xml', 'max_item' => 5]]),
        sourceEntry(['slug' => 'http', 'config' => ['feed_url' => 'http://blog.example.org/feed.xml']]),
        sourceEntry(['slug' => 'fine']),
    ]);

    try {
        app(SourceCatalog::class)->load($path);
        $this->fail('Expected the catalog to be refused.');
    } catch (InvalidSourceCatalogException $e) {
        $report = implode("\n", $e->errors);

        expect($report)->toContain('[Bad Slug]')
            ->and($report)->toContain('[no-feed]')
            ->and($report)->toContain('[typo]')->and($report)->toContain('max_item')
            ->and($report)->toContain('[http]')
            ->and($report)->not->toContain('[fine]');
    } finally {
        unlink($path);
    }
});

it('refuses duplicate slugs, unknown connectors and unreadable files', function (callable $path) {
    app(SourceCatalog::class)->load($path());
})->throws(InvalidSourceCatalogException::class)->with([
    'duplicate slug' => [fn () => sourcesFile([sourceEntry(), sourceEntry()])],
    'unknown connector' => [fn () => sourcesFile([sourceEntry(['connector' => 'carrier_pigeon'])])],
    'not a list' => [fn () => sourcesFile([])],
    'missing file' => [fn () => '/nonexistent/sources.json'],
    'broken json' => [function () {
        $path = tempnam(sys_get_temp_dir(), 'sources');
        file_put_contents($path, '{nope');

        return $path;
    }],
]);

// ------------------------------------------------------------------ sync semantics

it('never touches runtime state when policy changes', function () {
    $service = app(ContentSourceService::class);
    $catalog = app(SourceCatalog::class);

    $service->sync($catalog->load(sourcesFile([sourceEntry()])));

    $source = ContentSource::query()->where('slug', 'example-blog')->sole();
    $source->forceFill([
        'cursor' => ['etag' => '"abc"'],
        'health' => SourceHealth::Failing,
        'consecutive_failures' => 4,
        'last_error_code' => IngestionErrorCode::SourceError,
        'last_success_at' => now()->subDay(),
        'next_run_at' => now()->addHours(5),
    ])->save();

    $report = $service->sync($catalog->load(sourcesFile([sourceEntry(['reliability' => 60, 'interval_minutes' => 30, 'name' => 'Renamed'])])));
    $source->refresh();

    expect($report->updated)->toBe(1)
        ->and($source->name)->toBe('Renamed')
        ->and($source->reliability)->toBe(60)
        ->and($source->interval_minutes)->toBe(30)
        ->and($source->cursor)->toBe(['etag' => '"abc"'])
        ->and($source->health)->toBe(SourceHealth::Failing)
        ->and($source->consecutive_failures)->toBe(4)
        ->and($source->last_error_code)->toBe(IngestionErrorCode::SourceError)
        ->and($source->next_run_at)->not->toBeNull();
});

it('disables a source removed from the file instead of deleting its history', function () {
    $service = app(ContentSourceService::class);
    $catalog = app(SourceCatalog::class);

    $service->sync($catalog->load(sourcesFile([sourceEntry(), sourceEntry(['slug' => 'other-blog', 'config' => ['feed_url' => 'https://other.example.org/feed.xml']])])));
    $report = $service->sync($catalog->load(sourcesFile([sourceEntry()])));

    expect($report->disabled)->toBe(1)
        ->and(ContentSource::query()->where('slug', 'other-blog')->sole()->enabled)->toBeFalse()
        ->and(ContentSource::query()->where('slug', 'example-blog')->sole()->enabled)->toBeTrue()
        // Already disabled: the next sync has nothing more to do.
        ->and($service->sync($catalog->load(sourcesFile([sourceEntry()])))->disabled)->toBe(0);
});

it('makes a re-enabled source due immediately', function () {
    $source = ContentSource::factory()->create(['enabled' => false, 'next_run_at' => now()->addDay()]);

    app(ContentSourceService::class)->setEnabled($source, true);

    expect($source->refresh()->enabled)->toBeTrue()->and($source->next_run_at)->toBeNull();
});

it('stores config in an order jsonb keeps, so an unchanged entry is unchanged', function () {
    $entry = sourceEntry(['config' => ['tags' => ['php', 'laravel'], 'kind' => 'release', 'feed_url' => 'https://blog.example.org/feed.xml', 'title_prefix' => 'Laravel', 'max_items' => 10]]);
    $service = app(ContentSourceService::class);
    $catalog = app(SourceCatalog::class);

    $service->sync($catalog->load(sourcesFile([$entry])));

    expect($service->sync($catalog->load(sourcesFile([$entry])))->unchanged)->toBe(1);
});
