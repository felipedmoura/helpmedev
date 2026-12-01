<?php

use App\Data\Content\Classification;
use App\Data\Content\PublicationDecision;
use App\Data\Content\QualityScore;
use App\Enums\Content\ContentKind;
use App\Enums\Content\ContentStatus;
use App\Enums\Content\RejectionReason;
use App\Models\ContentSource;
use App\Services\Content\Pipeline\PublicationPolicy;
use Carbon\CarbonImmutable;

function decide(array $item = [], array $source = [], ?Classification $classification = null, float $score = 0.6): PublicationDecision
{
    return app(PublicationPolicy::class)->decide(
        ContentSource::factory()->make($source),
        normalizedItem($item),
        $classification ?? new Classification(['backend'], [], ['backend' => ['score' => 3.0, 'confidence' => 0.75, 'methods' => ['keyword']]]),
        new QualityScore($score, ['reliability' => 0.7, 'completeness' => 0.5, 'engagement' => null, 'topic_confidence' => 0.75, 'cross_source' => 0.0]),
    );
}

beforeEach(fn () => config([
    'helpmedev.content.archive_after_days' => 90,
    'helpmedev.content.auto_publish_min_quality' => 0.4,
    'helpmedev.content.review_below_reliability' => 40,
]));

it('publishes a good item from a trusted auto-publishing source', function () {
    $decision = decide();

    expect($decision->status)->toBe(ContentStatus::Published)->and($decision->rejection)->toBeNull();
});

it('rejects what is not about software', function () {
    $decision = decide(classification: new Classification([], [], []), score: 0.9);

    expect($decision->status)->toBe(ContentStatus::Rejected)->and($decision->rejection)->toBe(RejectionReason::OffTopic);
});

it('rejects very low quality and quarantines borderline quality', function () {
    expect(decide(score: 0.1)->rejection)->toBe(RejectionReason::LowQuality)
        ->and(decide(score: 0.1)->status)->toBe(ContentStatus::Rejected)
        ->and(decide(score: 0.3)->status)->toBe(ContentStatus::Quarantined)
        ->and(decide(score: 0.4)->status)->toBe(ContentStatus::Published);
});

it('holds items of sources that are not auto-published or not trusted', function () {
    expect(decide(source: ['auto_publish' => false])->status)->toBe(ContentStatus::Quarantined)
        ->and(decide(source: ['reliability' => 39])->status)->toBe(ContentStatus::Quarantined)
        ->and(decide(source: ['reliability' => 40])->status)->toBe(ContentStatus::Published);
});

it('holds time-sensitive items without a date, but not timeless ones', function () {
    expect(decide(['publishedAt' => null, 'kind' => ContentKind::Release])->status)->toBe(ContentStatus::Quarantined)
        ->and(decide(['publishedAt' => null, 'kind' => ContentKind::Article])->status)->toBe(ContentStatus::Quarantined)
        ->and(decide(['publishedAt' => null, 'kind' => ContentKind::Repository])->status)->toBe(ContentStatus::Published)
        ->and(decide(['publishedAt' => null, 'kind' => ContentKind::Question])->status)->toBe(ContentStatus::Published);
});

it('follows the configured thresholds', function () {
    config(['helpmedev.content.auto_publish_min_quality' => 0.8]);

    expect(decide(score: 0.6)->status)->toBe(ContentStatus::Quarantined)
        ->and(decide(score: 0.3)->status)->toBe(ContentStatus::Rejected);
});

it('archives what is already older than the feed keeps, but still rejects off-topic old items', function () {
    $old = ['publishedAt' => CarbonImmutable::now()->subDays(120)];

    expect(decide($old)->status)->toBe(ContentStatus::Archived)
        ->and(decide($old)->rejection)->toBeNull()
        ->and(decide(['publishedAt' => CarbonImmutable::now()->subDays(89)])->status)->toBe(ContentStatus::Published)
        ->and(decide($old, classification: new Classification([], [], []))->status)->toBe(ContentStatus::Rejected);
});
