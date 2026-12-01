<?php

namespace App\Services\Content\Pipeline;

use App\Data\Content\Classification;
use App\Data\Content\NormalizedItem;

/**
 * Extension point between classification and scoring for optional, provider-independent enrichment (summaries,
 * extracted technologies, relationships). The platform never depends on it: {@see NullEnricher} is the default and
 * the pipeline is complete without any AI provider.
 */
interface Enricher
{
    public function enrich(NormalizedItem $item, Classification $classification): Classification;
}
