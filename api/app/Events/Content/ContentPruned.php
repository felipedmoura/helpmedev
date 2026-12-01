<?php

namespace App\Events\Content;

use App\Data\Content\PruneReport;

final readonly class ContentPruned
{
    public function __construct(
        public PruneReport $report,
    ) {}
}
