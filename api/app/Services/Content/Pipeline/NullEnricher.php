<?php

namespace App\Services\Content\Pipeline;

use App\Data\Content\Classification;
use App\Data\Content\NormalizedItem;

final class NullEnricher implements Enricher
{
    public function enrich(NormalizedItem $item, Classification $classification): Classification
    {
        return $classification;
    }
}
