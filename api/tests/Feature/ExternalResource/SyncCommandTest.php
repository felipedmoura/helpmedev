<?php

use App\Enums\ExternalResource\ResourceKind;
use App\Enums\ExternalResource\ResourceSection;
use App\Enums\Locale;
use App\Events\ExternalResource\ExternalResourceCreated;
use App\Events\ExternalResource\ExternalResourceDeleted;
use App\Events\ExternalResource\ExternalResourceUpdated;
use App\Models\ExternalResource;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;

uses(RefreshDatabase::class);

/**
 * @param list<array<string, mixed>> $entries
 */
function catalogFile(array $entries): string
{
    $path = tempnam(sys_get_temp_dir(), 'catalog');
    file_put_contents($path, json_encode($entries, JSON_THROW_ON_ERROR));

    return $path;
}

function entry(string $slug, array $overrides = []): array
{
    return [
        'slug' => $slug,
        'kind' => 'library',
        'name' => ucfirst($slug),
        'url' => "https://{$slug}.example.org",
        'description' => ['en' => "About {$slug}."],
        'tags' => ['php'],
        ...$overrides,
    ];
}

it('creates, updates and deletes entries to match the file', function () {
    Event::fake();
    ExternalResource::factory()->create(['slug' => 'gone']);
    ExternalResource::factory()->create(['slug' => 'same', 'name' => 'Same', 'url' => 'https://same.example.org', 'description' => ['en' => 'About same.'], 'tags' => ['php']]);
    ExternalResource::factory()->create(['slug' => 'changed', 'name' => 'Old name']);

    $this->artisan('resources:sync', ['--path' => catalogFile([entry('same'), entry('changed', ['name' => 'New name']), entry('new')])])
        ->expectsOutput('Catalog synced: 1 created, 1 updated, 1 unchanged, 1 deleted.')
        ->assertSuccessful();

    expect(ExternalResource::query()->orderBy('slug')->pluck('slug')->all())->toBe(['changed', 'new', 'same'])
        ->and(ExternalResource::query()->where('slug', 'changed')->value('name'))->toBe('New name');

    Event::assertDispatched(ExternalResourceCreated::class, fn ($e) => $e->resource->slug === 'new');
    Event::assertDispatched(ExternalResourceUpdated::class, fn ($e) => $e->resource->slug === 'changed' && in_array('name', $e->changed, true));
    Event::assertDispatched(ExternalResourceDeleted::class, fn ($e) => $e->resource->slug === 'gone');
    Event::assertDispatchedTimes(ExternalResourceUpdated::class, 1);
});

it('is idempotent', function () {
    $path = catalogFile([
        entry('one', ['description' => ['en' => 'One.', 'pt' => 'Um.', 'es' => 'Uno.', 'fr' => 'Un.']]),
        entry('two'),
    ]);

    $this->artisan('resources:sync', ['--path' => $path])->assertSuccessful();
    $this->artisan('resources:sync', ['--path' => $path])
        ->expectsOutput('Catalog synced: 0 created, 0 updated, 2 unchanged, 0 deleted.')
        ->assertSuccessful();
});

it('rejects an invalid catalog without touching the database', function (array $entries) {
    ExternalResource::factory()->create(['slug' => 'kept']);

    $this->artisan('resources:sync', ['--path' => catalogFile($entries)])->assertFailed();

    expect(ExternalResource::query()->pluck('slug')->all())->toBe(['kept']);
})->with([
    'duplicate slug' => [[entry('a'), entry('a')]],
    'bad slug' => [[entry('Not A Slug')]],
    'unknown kind' => [[entry('a', ['kind' => 'podcast'])]],
    'http url' => [[entry('a', ['url' => 'http://insecure.example.org'])]],
    'missing english' => [[entry('a', ['description' => ['pt' => 'Só português.']])]],
    'unknown locale' => [[entry('a', ['description' => ['en' => 'x', 'de' => 'y']])]],
    'uppercase tag' => [[entry('a', ['tags' => ['PHP']])]],
]);

it('ships a valid catalog', function () {
    $this->artisan('resources:sync')->assertSuccessful();

    expect(ExternalResource::query()->count())->toBeGreaterThan(10);
});

it('ships workbench references of every kind, each translated and linked to its source', function () {
    $this->artisan('resources:sync')->assertSuccessful();

    $workbench = ExternalResource::query()->whereIn('kind', array_map(
        static fn (ResourceKind $kind): string => $kind->value,
        ResourceSection::Workbench->kinds(),
    ))->get();

    expect($workbench->pluck('kind')->unique()->count())->toBe(count(ResourceSection::Workbench->kinds()));

    foreach ($workbench as $resource) {
        expect($resource->url)->toStartWith('https://')
            ->and(array_keys($resource->description))->toEqualCanonicalizing(Locale::values());
    }
});
