<?php

namespace App\Events\Roadmap;

use App\Enums\Roadmap\RoadmapStatus;

/**
 * Dispatched when a vote is added or removed. Carries neither the item nor the voter (ADR 0020).
 */
final readonly class RoadmapVoteChanged
{
    public function __construct(
        public RoadmapStatus $status,
        public bool $added,
    ) {}
}
