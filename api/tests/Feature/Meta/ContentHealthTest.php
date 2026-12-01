<?php

use App\Enums\Content\SourceHealth;
use App\Jobs\Health\ProbeDependenciesJob;
use App\Models\ContentSource;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

// ------------------------------------------------------------------ content collection

function contentHealth(): array
{
    fakeNetkit();
    ProbeDependenciesJob::dispatchSync();

    return test()->getJson('/api/v1/health')->json('data');
}

it('is healthy when nothing is collected yet: a new install has nothing to be unhealthy about', function () {
    $health = contentHealth();

    expect(collect($health['dependencies'])->firstWhere('name', 'content')['status'])->toBe('up')
        ->and($health['status'])->toBe('up');
});

it('tolerates a few failing sources but reports degraded when most of them fail', function () {
    ContentSource::factory()->count(3)->create(['health' => SourceHealth::Healthy]);
    ContentSource::factory()->failing()->create();

    expect(collect(contentHealth()['dependencies'])->firstWhere('name', 'content')['status'])->toBe('up');

    // 4 of 7 failing is more than half.
    ContentSource::factory()->failing()->count(3)->create();

    $health = contentHealth();

    expect(collect($health['dependencies'])->firstWhere('name', 'content')['status'])->toBe('degraded')
        ->and($health['status'])->toBe('degraded');
});

it('ignores disabled sources and a switched-off ingestion', function () {
    ContentSource::factory()->failing()->count(3)->create(['enabled' => false]);
    ContentSource::factory()->create(['health' => SourceHealth::Healthy]);

    expect(collect(contentHealth()['dependencies'])->firstWhere('name', 'content')['status'])->toBe('up');

    ContentSource::factory()->failing()->count(5)->create();
    config(['helpmedev.content.ingestion_enabled' => false]);

    expect(collect(contentHealth()['dependencies'])->firstWhere('name', 'content')['status'])->toBe('up');
});

it('never makes the API unavailable: a content problem is degraded at worst', function () {
    ContentSource::factory()->failing()->count(4)->create();

    $this->getJson('/api/v1/health')->assertOk();
    contentHealth();

    $this->getJson('/api/v1/health')->assertOk()->assertJsonPath('data.status', 'degraded');
});
