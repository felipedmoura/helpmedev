<?php

use App\Data\Content\Classification;
use App\Data\Content\QualityScore;
use App\Models\ContentSource;
use App\Services\Content\Pipeline\QualityScorer;

function classification(float $confidence = 0.75): Classification
{
    return new Classification(['backend'], [], ['backend' => ['score' => 3.0, 'confidence' => $confidence, 'methods' => ['keyword']]]);
}

function score(array $item = [], array $source = [], ?Classification $classification = null, int $mentions = 1, ?float $known = null): QualityScore
{
    return app(QualityScorer::class)->score(ContentSource::factory()->make($source), normalizedItem($item), $classification ?? classification(), $mentions, $known);
}

it('explains the score with its components', function () {
    $score = score(['author' => 'Taylor', 'engagement' => 0.8], ['reliability' => 80]);

    expect($score->components)->toBe([
        'reliability' => 0.8,
        'completeness' => 1.0,
        'engagement' => 0.8,
        'topic_confidence' => 0.75,
        'cross_source' => 0.0,
    ])->and($score->total)->toBe(round((0.35 * 0.8 + 0.15 * 1.0 + 0.20 * 0.8 + 0.15 * 0.75 + 0.15 * 0.0), 3))
        ->and($score->toBreakdown()['total'])->toBe($score->total);
});

it('does not punish a source that reports no engagement', function () {
    $without = score(['engagement' => null], ['reliability' => 80]);

    expect($without->components['engagement'])->toBeNull()
        // Engagement (0.20) is left out; a single sighting still counts as a cross-source score of 0.
        ->and($without->total)->toBe(round((0.35 * 0.8 + 0.15 * 0.85 + 0.15 * 0.75 + 0.15 * 0.0) / 0.80, 3));
});

it('cannot be carried by popularity alone', function () {
    $viral = score(['engagement' => 1.0, 'summary' => null, 'publishedAt' => null], ['reliability' => 20], classification(0.1));
    $solid = score(['engagement' => null], ['reliability' => 90], classification(0.9));

    expect($viral->total)->toBeLessThan($solid->total);
});

it('rewards the same item being seen on more sources', function () {
    expect(score(mentions: 1)->components['cross_source'])->toBe(0.0)
        ->and(score(mentions: 2)->components['cross_source'])->toBe(0.5)
        ->and(score(mentions: 3)->components['cross_source'])->toBe(1.0)
        ->and(score(mentions: 9)->components['cross_source'])->toBe(1.0)
        ->and(score(mentions: 3)->total)->toBeGreaterThan(score(mentions: 1)->total);
});

it('keeps the best engagement ever seen for an item', function () {
    expect(score(['engagement' => 0.2], known: 0.9)->components['engagement'])->toBe(0.9)
        ->and(score(['engagement' => 0.9], known: 0.2)->components['engagement'])->toBe(0.9)
        ->and(score(['engagement' => null], known: 0.4)->components['engagement'])->toBe(0.4);
});

it('scores completeness from summary, date and author', function () {
    $none = score(['summary' => null, 'publishedAt' => null, 'author' => null]);
    $all = score(['author' => 'Someone']);

    expect($none->components['completeness'])->toBe(0.0)
        ->and($all->components['completeness'])->toBe(1.0)
        ->and(score(['summary' => null, 'author' => null])->components['completeness'])->toBe(0.35);
});

it('stays within 0 and 1 whatever the inputs', function () {
    $low = score(['summary' => null, 'publishedAt' => null, 'engagement' => 0.0], ['reliability' => 0], classification(0.0));
    $high = score(['author' => 'x', 'engagement' => 1.0], ['reliability' => 100], classification(1.0), mentions: 5);
    $odd = score([], ['reliability' => 250]);

    expect($low->total)->toBeBetween(0.0, 1.0)
        ->and($high->total)->toBeBetween(0.0, 1.0)
        ->and($odd->components['reliability'])->toBe(1.0);
});

it('re-scores an item that is seen again from its stored breakdown', function () {
    $first = score(['author' => 'x', 'engagement' => 0.4], ['reliability' => 80]);

    $again = app(QualityScorer::class)->withSighting($first->toBreakdown(), mentions: 2, engagement: 0.9);

    expect($again->components['reliability'])->toBe($first->components['reliability'])
        ->and($again->components['completeness'])->toBe($first->components['completeness'])
        ->and($again->components['topic_confidence'])->toBe($first->components['topic_confidence'])
        ->and($again->components['cross_source'])->toBe(0.5)
        ->and($again->components['engagement'])->toBe(0.9)
        ->and($again->total)->toBeGreaterThan($first->total);
});

it('never lowers the engagement of an item when a later sighting reports less', function () {
    $first = score(['engagement' => 0.8]);

    expect(app(QualityScorer::class)->withSighting($first->toBreakdown(), 1, 0.1)->components['engagement'])->toBe(0.8)
        ->and(app(QualityScorer::class)->withSighting($first->toBreakdown(), 1, null)->components['engagement'])->toBe(0.8);
});

it('cannot re-score an item whose stored breakdown is incomplete', function () {
    expect(app(QualityScorer::class)->withSighting([], 2, 0.5))->toBeNull()
        ->and(app(QualityScorer::class)->withSighting(['reliability' => 0.5], 2, 0.5))->toBeNull();
});
