<?php

use App\Enums\Content\ContentStatus;
use App\Events\Content\ContentItemStatusChanged;
use App\Events\Content\ContentPruned;
use App\Exceptions\Content\ItemNotReviewableException;
use App\Models\ContentItem;
use App\Models\ContentMention;
use App\Models\IngestionRun;
use App\Services\Content\ContentMaintenanceService;
use App\Services\Content\ContentReviewService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->travelTo('2026-12-01 12:00:00');
    config(['helpmedev.content.archive_after_days' => 90, 'helpmedev.content.purge_rejected_after_days' => 30, 'helpmedev.content.run_retention_days' => 30]);
});

// ------------------------------------------------------------------ retention

it('archives old public and held items by their effective date, and leaves recent ones', function () {
    $old = ContentItem::factory()->create(['published_at' => now()->subDays(100)]);
    $oldHeld = ContentItem::factory()->status(ContentStatus::Quarantined)->create(['published_at' => now()->subDays(100)]);
    $undatedOld = ContentItem::factory()->undated()->create(['discovered_at' => now()->subDays(95)]);
    $recent = ContentItem::factory()->create(['published_at' => now()->subDays(10)]);
    $oldButRediscovered = ContentItem::factory()->create(['published_at' => now()->subDays(200), 'discovered_at' => now()->subDay()]);

    $report = app(ContentMaintenanceService::class)->prune();

    expect($report->archived)->toBe(4)
        ->and($old->fresh()->status)->toBe(ContentStatus::Archived)
        ->and($oldHeld->fresh()->status)->toBe(ContentStatus::Archived)
        ->and($undatedOld->fresh()->status)->toBe(ContentStatus::Archived)
        ->and($recent->fresh()->status)->toBe(ContentStatus::Published)
        // Published long ago but only just found: judged by its publication date, like the feed does.
        ->and($oldButRediscovered->fresh()->status)->toBe(ContentStatus::Archived);
});

it('forgets rejected and failed items after the retention period, with their mentions', function () {
    $stale = ContentItem::factory()->status(ContentStatus::Rejected)->create(['updated_at' => now()->subDays(40)]);
    ContentMention::factory()->create(['item_id' => $stale->id]);
    ContentItem::factory()->status(ContentStatus::Failed)->create(['updated_at' => now()->subDays(31)]);
    $fresh = ContentItem::factory()->status(ContentStatus::Rejected)->create(['updated_at' => now()->subDays(5)]);
    $archived = ContentItem::factory()->status(ContentStatus::Archived)->create(['updated_at' => now()->subDays(400)]);

    $report = app(ContentMaintenanceService::class)->prune();

    expect($report->purgedItems)->toBe(2)
        ->and(ContentItem::query()->whereKey([$fresh->id, $archived->id])->count())->toBe(2)
        ->and(ContentMention::query()->count())->toBe(0);
});

it('keeps run history for the configured period only', function () {
    IngestionRun::factory()->create(['started_at' => now()->subDays(31)]);
    IngestionRun::factory()->create(['started_at' => now()->subDays(29)]);

    $report = app(ContentMaintenanceService::class)->prune();

    expect($report->purgedRuns)->toBe(1)->and(IngestionRun::query()->count())->toBe(1);
});

it('is idempotent and announces what it did', function () {
    Event::fake([ContentPruned::class]);
    ContentItem::factory()->create(['published_at' => now()->subDays(100)]);

    $service = app(ContentMaintenanceService::class);

    expect($service->prune()->archived)->toBe(1)->and($service->prune()->archived)->toBe(0);

    Event::assertDispatchedTimes(ContentPruned::class, 2);
});

// ------------------------------------------------------------------ review

it('publishes or rejects an item the rules held back, and says so', function () {
    Event::fake([ContentItemStatusChanged::class]);
    $held = ContentItem::factory()->status(ContentStatus::Quarantined)->create();
    $other = ContentItem::factory()->status(ContentStatus::Quarantined)->create();
    $review = app(ContentReviewService::class);

    $review->publish($held);
    $review->reject($other);

    expect($held->fresh()->status)->toBe(ContentStatus::Published)
        ->and($held->fresh()->rejection_reason)->toBeNull()
        ->and($other->fresh()->status)->toBe(ContentStatus::Rejected)
        ->and($other->fresh()->rejection_reason?->value)->toBe('manual');

    Event::assertDispatched(ContentItemStatusChanged::class, fn (ContentItemStatusChanged $event) => $event->item->is($held) && $event->old === ContentStatus::Quarantined && $event->new === ContentStatus::Published);
});

it('can recover an item the classifier wrongly rejected', function () {
    $item = ContentItem::factory()->status(ContentStatus::Rejected)->create(['rejection_reason' => 'off_topic']);

    app(ContentReviewService::class)->publish($item);

    expect($item->fresh()->status)->toBe(ContentStatus::Published)->and($item->fresh()->rejection_reason)->toBeNull();
});

it('does nothing, and says nothing, when the item already has that status', function () {
    Event::fake([ContentItemStatusChanged::class]);
    $item = ContentItem::factory()->status(ContentStatus::Rejected)->create();

    app(ContentReviewService::class)->reject($item);

    Event::assertNotDispatched(ContentItemStatusChanged::class);
});

it('refuses to review items that are public, archived or failed', function (ContentStatus $status) {
    app(ContentReviewService::class)->publish(ContentItem::factory()->status($status)->create());
})->throws(ItemNotReviewableException::class)->with([ContentStatus::Published, ContentStatus::Archived, ContentStatus::Failed, ContentStatus::Processing, ContentStatus::Discovered]);
