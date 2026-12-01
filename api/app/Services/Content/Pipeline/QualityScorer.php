<?php

namespace App\Services\Content\Pipeline;

use App\Data\Content\Classification;
use App\Data\Content\NormalizedItem;
use App\Data\Content\QualityScore;
use App\Models\ContentSource;

/**
 * Explainable quality, a weighted mean of independent components (each 0-1):
 *
 * - reliability: how far the source is trusted (declared with the source)
 * - completeness: a summary, a known date and an author
 * - engagement: what the source's own readers did, scaled by the connector. Missing for sources that do not report
 *   it: the component is left out and the others are renormalized, so a blog is not punished for having no votes
 * - topic confidence: how sure the classifier is
 * - cross source: the same item showing up on more than one source
 *
 * Popularity is one component of five and cannot carry an item alone, which keeps it from standing in for quality.
 */
final class QualityScorer
{
    public const array WEIGHTS = [
        'reliability' => 0.35,
        'completeness' => 0.15,
        'engagement' => 0.20,
        'topic_confidence' => 0.15,
        'cross_source' => 0.15,
    ];

    /**
     * @param int $mentions How many sources have shown the item, this one included.
     * @param float|null $knownEngagement Best engagement already stored for the item; a later sighting never lowers it.
     */
    public function score(ContentSource $source, NormalizedItem $item, Classification $classification, int $mentions = 1, ?float $knownEngagement = null): QualityScore
    {
        $engagement = match (true) {
            $item->engagement === null => $knownEngagement,
            $knownEngagement === null => $item->engagement,
            default => max($item->engagement, $knownEngagement),
        };

        $components = [
            'reliability' => round(max(0, min(100, $source->reliability)) / 100, 3),
            'completeness' => $this->completeness($item),
            'engagement' => $engagement === null ? null : round($engagement, 3),
            'topic_confidence' => round($classification->confidence(), 3),
            'cross_source' => round(min(1.0, max(0, $mentions - 1) / 2), 3),
        ];

        return $this->combine($components);
    }

    /**
     * The score of an item that was already scored, after another sighting: reliability, completeness and topic
     * confidence are properties of the item and keep their stored values; only the cross-source and engagement
     * components move.
     *
     * @param array<string, mixed> $breakdown The item's stored `score_breakdown`.
     * @param int $mentions Sightings of the item across all sources, this one included.
     */
    public function withSighting(array $breakdown, int $mentions, ?float $engagement): ?QualityScore
    {
        $reliability = $breakdown['reliability'] ?? null;
        $completeness = $breakdown['completeness'] ?? null;
        $confidence = $breakdown['topic_confidence'] ?? null;

        if (!is_numeric($reliability) || !is_numeric($completeness) || !is_numeric($confidence)) {
            return null;
        }

        $known = is_numeric($breakdown['engagement'] ?? null) ? (float) $breakdown['engagement'] : null;
        $best = $engagement === null ? $known : ($known === null ? $engagement : max($known, $engagement));

        return $this->combine([
            'reliability' => (float) $reliability,
            'completeness' => (float) $completeness,
            'engagement' => $best === null ? null : round($best, 3),
            'topic_confidence' => (float) $confidence,
            'cross_source' => round(min(1.0, max(0, $mentions - 1) / 2), 3),
        ]);
    }

    /**
     * @param array{reliability: float, completeness: float, engagement: float|null, topic_confidence: float, cross_source: float} $components
     */
    private function combine(array $components): QualityScore
    {
        $weighted = 0.0;
        $weights = 0.0;

        foreach (self::WEIGHTS as $name => $weight) {
            if ($components[$name] === null) {
                continue;
            }

            $weighted += $weight * $components[$name];
            $weights += $weight;
        }

        return new QualityScore(round($weighted / $weights, 3), $components);
    }

    private function completeness(NormalizedItem $item): float
    {
        return round(
            ($item->summary !== null ? 0.5 : 0.0) + ($item->publishedAt !== null ? 0.35 : 0.0) + ($item->author !== null ? 0.15 : 0.0),
            3,
        );
    }
}
