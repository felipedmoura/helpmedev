<?php

namespace App\Events\Content;

use App\Enums\Content\SourceHealth;
use App\Models\ContentSource;

/**
 * A source moved between healthy, degraded and failing. Dispatched once per transition, not per failed run.
 */
final readonly class ContentSourceHealthChanged
{
    public function __construct(
        public ContentSource $source,
        public SourceHealth $old,
        public SourceHealth $new,
    ) {}
}
