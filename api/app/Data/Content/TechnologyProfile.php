<?php

namespace App\Data\Content;

/**
 * A technology and what it is connected to: what it builds on and what builds on it (from the taxonomy), and what
 * the discovered content mentions alongside it (from the data).
 */
final readonly class TechnologyProfile
{
    /**
     * @param list<Technology> $ancestors Everything it builds on, nearest first (laravel: php).
     * @param list<Technology> $children Technologies that build directly on it.
     * @param list<array{technology: Technology, shared: int}> $related Technologies mentioned in the same published
     *                                                                  items over the last 90 days, most shared first.
     * @param int $items Published items about it in the last 30 days.
     */
    public function __construct(
        public Technology $technology,
        public array $ancestors,
        public array $children,
        public array $related,
        public int $items,
    ) {}
}
