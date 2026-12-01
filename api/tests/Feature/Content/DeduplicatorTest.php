<?php

use App\Models\ContentItem;
use App\Models\ContentMention;
use App\Models\ContentSource;
use App\Services\Content\Pipeline\Deduplicator;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(fn () => $this->travelTo('2026-12-01 12:00:00'));

/**
 * @param array<string, mixed> $overrides
 */
function knownItem(array $overrides = []): ContentItem
{
    $normalized = normalizedItem(['title' => 'Postgres 18 adds asynchronous I/O to the storage layer', 'url' => 'https://blog.example.org/pg18', ...$overrides]);

    return ContentItem::factory()->create([
        'title' => $normalized->title,
        'url' => $normalized->url,
        'url_hash' => $normalized->urlHash,
        'title_fingerprint' => $normalized->titleFingerprint,
        'discovered_at' => now()->subDay(),
    ]);
}

it('finds nothing when the item is new', function () {
    knownItem();

    expect((new Deduplicator)->find(ContentSource::factory()->create(), normalizedItem(['title' => 'Something completely different', 'url' => 'https://other.example.org/x'])))->toBeNull();
});

it('finds an item by the id its own source gave it, even when the address changed', function () {
    $source = ContentSource::factory()->create();
    $item = knownItem();
    ContentMention::factory()->create(['item_id' => $item->id, 'source_id' => $source->id, 'external_id' => 'guid-1']);

    $found = (new Deduplicator)->find($source, normalizedItem(['externalId' => 'guid-1', 'title' => 'Renamed completely', 'url' => 'https://blog.example.org/new-address']));

    expect($found?->is($item))->toBeTrue();
});

it('does not confuse the same external id on different sources', function () {
    $item = knownItem();
    ContentMention::factory()->create(['item_id' => $item->id, 'source_id' => ContentSource::factory()->create()->id, 'external_id' => 'guid-1']);

    expect((new Deduplicator)->find(ContentSource::factory()->create(), normalizedItem(['externalId' => 'guid-1', 'title' => 'Unrelated', 'url' => 'https://elsewhere.example.org/y'])))->toBeNull();
});

it('finds an item by canonical address, ignoring tracking, scheme and www', function () {
    $item = knownItem();

    $found = (new Deduplicator)->find(ContentSource::factory()->create(), normalizedItem(['title' => 'Other words entirely', 'url' => 'http://www.blog.example.org/pg18/?utm_source=x#top']));

    expect($found?->is($item))->toBeTrue();
});

it('finds an item with the same title elsewhere within the window, but not long ago', function () {
    $item = knownItem();
    $source = ContentSource::factory()->create();
    $same = normalizedItem(['title' => 'Postgres 18 adds asynchronous I/O to the storage layer', 'url' => 'https://mirror.example.net/post']);

    expect((new Deduplicator)->find($source, $same)?->is($item))->toBeTrue();

    $item->forceFill(['discovered_at' => now()->subDays(9)])->save();

    expect((new Deduplicator)->find($source, $same))->toBeNull();
});

it('finds a reworded headline by similarity', function () {
    $item = knownItem();
    $reworded = normalizedItem(['title' => 'Postgres 18 adds asynchronous I/O in the storage layer', 'url' => 'https://mirror.example.net/post']);

    expect((new Deduplicator)->find(ContentSource::factory()->create(), $reworded)?->is($item))->toBeTrue();
});

it('does not merge different stories that share a few words, nor very short titles', function () {
    knownItem();
    $source = ContentSource::factory()->create();

    $different = normalizedItem(['title' => 'Postgres 18 release notes', 'url' => 'https://mirror.example.net/notes']);

    ContentItem::factory()->create(['title' => 'Rust 1.100', 'title_fingerprint' => 'x', 'url_hash' => hash('sha256', 'a'), 'discovered_at' => now()->subHour()]);

    expect((new Deduplicator)->find($source, $different))->toBeNull()
        ->and((new Deduplicator)->find($source, normalizedItem(['title' => 'Rust 1.101', 'url' => 'https://mirror.example.net/rust'])))->toBeNull();
});

it('sees items created during the same run', function () {
    $dedup = new Deduplicator;
    $source = ContentSource::factory()->create();

    expect($dedup->find($source, normalizedItem(['title' => 'Postgres 18 adds asynchronous I/O to the storage layer', 'url' => 'https://a.example.org/1'])))->toBeNull();

    // Created after the index was built: only remember() makes it visible to the fuzzy pass.
    $created = knownItem(['url' => 'https://a.example.org/1']);
    $dedup->remember($created);

    $found = $dedup->find($source, normalizedItem(['title' => 'Postgres 18 adds asynchronous I/O in the storage layer', 'url' => 'https://b.example.org/2']));

    expect($found?->is($created))->toBeTrue();
});
