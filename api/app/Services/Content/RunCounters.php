<?php

namespace App\Services\Content;

use App\Models\IngestionRun;

/**
 * What one run did, as it happens. Becomes the {@see IngestionRun} row.
 */
final class RunCounters
{
    public int $fetched = 0;

    public int $created = 0;

    public int $mergedDuplicates = 0;

    public int $rejected = 0;

    public int $quarantined = 0;
}
