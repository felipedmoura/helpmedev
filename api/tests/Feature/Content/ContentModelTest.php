<?php

use App\Enums\Content\ContentKind;
use App\Enums\Content\ContentStatus;
use App\Enums\Content\ContentTopic;
use App\Models\ContentItem;
use App\Models\ContentMention;
use App\Models\ContentSource;
use App\Models\IngestionRun;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

it('treats only published items as public', function () {
    ContentItem::factory()->create(['title' => 'Visible']);

    foreach (ContentStatus::cases() as $status) {
        if ($status !== ContentStatus::Published) {
            ContentItem::factory()->status($status)->create(['title' => "Hidden {$status->value}"]);
        }
    }

    expect(ContentItem::query()->published()->pluck('title')->all())->toBe(['Visible'])
        ->and(ContentStatus::Published->isPublic())->toBeTrue()
        ->and(collect(ContentStatus::cases())->filter->isPublic())->toHaveCount(1);
});

it('filters by topic, technology, kind and source', function () {
    $source = ContentSource::factory()->create(['slug' => 'blog-a']);
    $other = ContentSource::factory()->create(['slug' => 'blog-b']);

    $match = ContentItem::factory()->withTopics([ContentTopic::Backend->value, ContentTopic::Apis->value])
        ->create(['technologies' => ['laravel'], 'kind' => ContentKind::Release]);
    ContentItem::factory()->withTopics([ContentTopic::Frontend->value])->create();

    ContentMention::factory()->create(['item_id' => $match->id, 'source_id' => $source->id]);
    ContentMention::factory()->create(['source_id' => $other->id]);

    expect(ContentItem::query()->withTopic(ContentTopic::Backend)->pluck('id')->all())->toBe([$match->id])
        ->and(ContentItem::query()->withTechnology('laravel')->pluck('id')->all())->toBe([$match->id])
        ->and(ContentItem::query()->withTechnology('rails')->count())->toBe(0)
        ->and(ContentItem::query()->ofKind(ContentKind::Release)->pluck('id')->all())->toBe([$match->id])
        ->and(ContentItem::query()->fromSource('blog-a')->pluck('id')->all())->toBe([$match->id]);
});

it('orders and filters by published date, falling back to the discovery date for undated items', function () {
    $newest = ContentItem::factory()->create(['title' => 'Newest', 'published_at' => now()->subHour(), 'discovered_at' => now()->subDay()]);
    $undated = ContentItem::factory()->undated()->create(['title' => 'Undated', 'discovered_at' => now()->subHours(3)]);
    $oldest = ContentItem::factory()->create(['title' => 'Oldest', 'published_at' => now()->subWeek(), 'discovered_at' => now()->subHour()]);

    expect(ContentItem::query()->recent()->pluck('title')->all())->toBe(['Newest', 'Undated', 'Oldest'])
        ->and(ContentItem::query()->since(now()->subDay())->pluck('id')->all())->toContain($newest->id, $undated->id)
        ->and(ContentItem::query()->since(now()->subDay())->pluck('id')->all())->not->toContain($oldest->id);

    expect($undated->fresh()->published_at)->toBeNull();
});

it('orders the top list by quality, then recency', function () {
    ContentItem::factory()->create(['title' => 'Low', 'quality_score' => 0.2]);
    ContentItem::factory()->create(['title' => 'High old', 'quality_score' => 0.9, 'published_at' => now()->subDays(2)]);
    ContentItem::factory()->create(['title' => 'High new', 'quality_score' => 0.9, 'published_at' => now()->subHour()]);

    expect(ContentItem::query()->top()->pluck('title')->all())->toBe(['High new', 'High old', 'Low']);
});

it('searches title and summary and survives any user text', function () {
    ContentItem::factory()->create(['title' => 'Laravel queues explained', 'summary' => 'Workers and retries.']);
    ContentItem::factory()->create(['title' => 'Unrelated', 'summary' => 'Something about retries in Go.']);
    ContentItem::factory()->create(['title' => 'Nothing', 'summary' => null]);

    expect(ContentItem::query()->search('laravel')->count())->toBe(1)
        ->and(ContentItem::query()->search('retries')->count())->toBe(2)
        ->and(ContentItem::query()->search('"laravel queues"')->count())->toBe(1)
        ->and(ContentItem::query()->search('retries -laravel')->count())->toBe(1)
        ->and(ContentItem::query()->search('zzzz')->count())->toBe(0);

    foreach (['"', '-', 'or', '(((', "'; drop table content_items; --", '!!!', ':*', '&|!'] as $hostile) {
        expect(fn () => ContentItem::query()->search($hostile)->count())->not->toThrow(Throwable::class);
    }

    expect(ContentItem::query()->count())->toBe(3);
});

it('ranks title matches above summary matches', function () {
    ContentItem::factory()->create(['title' => 'Something else', 'summary' => 'Mentions postgres once.']);
    $title = ContentItem::factory()->create(['title' => 'Postgres internals', 'summary' => 'Other text.']);

    $ids = ContentItem::query()->search('postgres')
        ->orderByRaw("ts_rank(search_vector, websearch_to_tsquery('simple', ?)) desc", ['postgres'])
        ->pluck('id')->all();

    expect($ids[0])->toBe($title->id);
});

it('keeps one item per canonical URL', function () {
    $item = ContentItem::factory()->create();

    // A savepoint keeps the test's own transaction usable after the expected constraint failure.
    expect(fn () => DB::transaction(fn () => ContentItem::factory()->create(['url_hash' => $item->url_hash])))
        ->toThrow(QueryException::class);
});

it('keeps one mention per source and external id, and deletes mentions with their item', function () {
    $source = ContentSource::factory()->create();
    $item = ContentItem::factory()->create();

    ContentMention::factory()->create(['item_id' => $item->id, 'source_id' => $source->id, 'external_id' => '42']);

    expect(fn () => DB::transaction(fn () => ContentMention::factory()->create(['source_id' => $source->id, 'external_id' => '42'])))
        ->toThrow(QueryException::class);

    $item->delete();

    expect(ContentMention::query()->count())->toBe(0);
});

it('casts source runtime state and keeps the item when its source is deleted', function () {
    $source = ContentSource::factory()->failing(3)->create();
    $item = ContentItem::factory()->create(['primary_source_id' => $source->id]);
    IngestionRun::factory()->create(['source_id' => $source->id]);

    expect($source->fresh()->health->value)->toBe('failing')
        ->and($source->fresh()->cursor)->toBe([])
        ->and($source->runs)->toHaveCount(1);

    $source->delete();

    expect($item->fresh()->primary_source_id)->toBeNull()
        ->and(IngestionRun::query()->count())->toBe(0);
});
