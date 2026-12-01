<?php

namespace App\Enums\Content;

use App\Enums\Concerns\Collectable;

enum ContentSort: string
{
    use Collectable;

    case Recent = 'recent';
    /** Highest quality first. Quality is not popularity: see the score breakdown in ADR 0031. */
    case Top = 'top';
    /** Best text match first; only meaningful with a search term. */
    case Relevance = 'relevance';
}
