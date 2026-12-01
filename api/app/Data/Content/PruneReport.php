<?php

namespace App\Data\Content;

final readonly class PruneReport
{
    public function __construct(
        public int $archived,
        public int $purgedItems,
        public int $purgedRuns,
    ) {}
}
