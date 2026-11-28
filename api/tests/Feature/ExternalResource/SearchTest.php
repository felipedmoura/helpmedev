<?php

use App\Enums\ExternalResource\ResourceKind;
use App\Models\ExternalResource;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

const RESOURCES_URI = '/api/v1/resources';

function resource(string $slug, ResourceKind $kind, array $overrides = []): ExternalResource
{
    return ExternalResource::factory()->create([
        'slug' => $slug,
        'kind' => $kind,
        'name' => str($slug)->headline()->toString(),
        ...$overrides,
    ]);
}

it('lists resources with an explicit contract and pagination', function () {
    resource('zod', ResourceKind::Library, [
        'url' => 'https://zod.dev/',
        'description' => ['en' => 'Schema validation.', 'pt' => 'Validação de schemas.'],
        'tags' => ['typescript', 'validation'],
        'repository_url' => 'https://github.com/colinhacks/zod',
        'license' => 'MIT',
    ]);

    $this->getJson(RESOURCES_URI)
        ->assertOk()
        ->assertExactJsonStructure([
            'data' => [['slug', 'kind', 'section', 'name', 'url', 'description', 'tags', 'repository_url', 'license', 'featured']],
            'links' => ['first', 'last', 'prev', 'next'],
            'meta' => ['current_page', 'from', 'last_page', 'links', 'path', 'per_page', 'to', 'total'],
        ])
        ->assertJsonPath('data.0', [
            'slug' => 'zod',
            'kind' => 'library',
            'section' => 'discover',
            'name' => 'Zod',
            'url' => 'https://zod.dev/',
            'description' => 'Schema validation.',
            'tags' => ['typescript', 'validation'],
            'repository_url' => 'https://github.com/colinhacks/zod',
            'license' => 'MIT',
            'featured' => false,
        ]);
});

it('localizes descriptions with an English fallback', function () {
    resource('zod', ResourceKind::Library, ['description' => ['en' => 'Schema validation.', 'pt' => 'Validação de schemas.']]);

    $this->getJson(RESOURCES_URI, ['Accept-Language' => 'pt-BR'])->assertJsonPath('data.0.description', 'Validação de schemas.');
    $this->getJson(RESOURCES_URI, ['Accept-Language' => 'fr'])->assertJsonPath('data.0.description', 'Schema validation.');
});

it('filters by section, kind and tag', function () {
    resource('mdn', ResourceKind::Documentation, ['tags' => ['web']]);
    resource('zod', ResourceKind::Library, ['tags' => ['typescript']]);
    resource('pokeapi', ResourceKind::Api, ['tags' => ['rest', 'web']]);

    $slugs = fn (string $query) => collect($this->getJson(RESOURCES_URI.$query)->assertOk()->json('data'))->pluck('slug')->all();

    expect($slugs('?section=resources'))->toBe(['mdn'])
        ->and($slugs('?section=discover'))->toBe(['pokeapi', 'zod'])
        ->and($slugs('?kind=api'))->toBe(['pokeapi'])
        ->and($slugs('?tag=web'))->toBe(['mdn', 'pokeapi'])
        ->and($slugs('?section=discover&tag=WEB'))->toBe(['pokeapi']);
});

it('searches names, descriptions and tags case-insensitively', function () {
    resource('mdn', ResourceKind::Documentation, ['name' => 'MDN Web Docs', 'description' => ['en' => 'Reference for HTML.', 'pt' => 'Referência de HTML.']]);
    resource('zod', ResourceKind::Library, ['tags' => ['validation']]);
    resource('percent', ResourceKind::Tool, ['name' => '100% Tool']);

    $slugs = fn (string $q, string $locale = 'en') => collect($this->getJson(RESOURCES_URI.'?q='.urlencode($q), ['Accept-Language' => $locale])->json('data'))->pluck('slug')->all();

    expect($slugs('mdn web'))->toBe(['mdn'])
        ->and($slugs('html'))->toBe(['mdn'])
        ->and($slugs('referência', 'pt'))->toBe(['mdn'])
        ->and($slugs('VALIDATION'))->toBe(['zod'])
        ->and($slugs('%'))->toBe(['percent']);
});

it('orders featured entries first, then by name', function () {
    resource('b', ResourceKind::Library, ['name' => 'Beta']);
    resource('a', ResourceKind::Library, ['name' => 'Alpha']);
    resource('c', ResourceKind::Library, ['name' => 'Charlie', 'featured' => true]);

    expect(collect($this->getJson(RESOURCES_URI)->json('data'))->pluck('slug')->all())->toBe(['c', 'a', 'b']);
});

it('paginates', function () {
    ExternalResource::factory()->count(5)->create();

    $this->getJson(RESOURCES_URI.'?per_page=2&page=3')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.total', 5)
        ->assertJsonPath('meta.last_page', 3);
});

it('validates filters', function (string $query, string $field) {
    $this->getJson(RESOURCES_URI.$query)
        ->assertUnprocessable()
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonValidationErrors($field);
})->with([
    'unknown section' => ['?section=elsewhere', 'section'],
    'unknown kind' => ['?kind=podcast', 'kind'],
    'page size too big' => ['?per_page=500', 'per_page'],
    'page not a number' => ['?page=two', 'page'],
    'query too long' => ['?q='.str_repeat('a', 101), 'q'],
]);

it('returns facets with counts', function () {
    resource('mdn', ResourceKind::Documentation, ['tags' => ['web', 'css']]);
    resource('zod', ResourceKind::Library, ['tags' => ['typescript']]);
    resource('query', ResourceKind::Library, ['tags' => ['typescript', 'react']]);

    $this->getJson(RESOURCES_URI.'/facets?section=discover')
        ->assertOk()
        ->assertExactJson([
            'data' => [
                'kinds' => [['kind' => 'library', 'section' => 'discover', 'count' => 2]],
                'tags' => [['tag' => 'typescript', 'count' => 2], ['tag' => 'react', 'count' => 1]],
            ],
        ]);
});
