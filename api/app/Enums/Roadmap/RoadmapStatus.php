<?php

namespace App\Enums\Roadmap;

use App\Enums\Concerns\Collectable;

/**
 * Where an item stands on the roadmap board, in column order.
 */
enum RoadmapStatus: string
{
    use Collectable;

    case Idea = 'idea';
    case Planned = 'planned';
    case InProgress = 'in_progress';
    case Done = 'done';

    /**
     * Shipped items are history, not a request: only open items take votes.
     */
    public function acceptsVotes(): bool
    {
        return $this !== self::Done;
    }
}
