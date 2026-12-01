<?php

namespace App\Data\Content;

/**
 * Explainable 0-1 quality of an item. Recency is deliberately not part of it: it is applied when reading, so the
 * stored score does not go stale.
 */
final readonly class QualityScore
{
    /**
     * @param array{reliability: float, completeness: float, engagement: float|null, topic_confidence: float, cross_source: float} $components
     */
    public function __construct(
        public float $total,
        public array $components,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function toBreakdown(): array
    {
        return [...$this->components, 'total' => $this->total];
    }
}
