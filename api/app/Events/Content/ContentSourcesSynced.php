<?php

namespace App\Events\Content;

use App\Data\Content\SourcesSyncReport;

final readonly class ContentSourcesSynced
{
    public function __construct(
        public SourcesSyncReport $report,
    ) {}
}
