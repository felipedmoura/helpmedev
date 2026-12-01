<?php

namespace App\Data\Content;

/**
 * Topics and technologies found for an item, with the evidence for each topic so the result can be explained.
 */
final readonly class Classification
{
    /**
     * @param list<string> $topics ContentTopic values, strongest first.
     * @param list<string> $technologies Taxonomy technology ids.
     * @param array<string, array{score: float, confidence: float, methods: list<string>}> $evidence Per topic.
     */
    public function __construct(
        public array $topics,
        public array $technologies,
        public array $evidence,
    ) {}

    /** Confidence of the strongest topic, 0 when there is none. */
    public function confidence(): float
    {
        return $this->evidence === [] ? 0.0 : max(array_column($this->evidence, 'confidence'));
    }

    public function isEmpty(): bool
    {
        return $this->topics === [];
    }
}
