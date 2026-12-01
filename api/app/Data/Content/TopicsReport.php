<?php

namespace App\Data\Content;

use Carbon\CarbonImmutable;

final readonly class TopicsReport
{
    /**
     * @param list<TrendStat> $topics Every topic with published content, most items first.
     * @param list<TrendStat> $technologies The most mentioned technologies.
     */
    public function __construct(
        public CarbonImmutable $generatedAt,
        public array $topics,
        public array $technologies,
    ) {}
}
