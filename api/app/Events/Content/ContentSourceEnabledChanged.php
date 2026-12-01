<?php

namespace App\Events\Content;

use App\Models\ContentSource;

final readonly class ContentSourceEnabledChanged
{
    public function __construct(
        public ContentSource $source,
        public bool $old,
        public bool $new,
    ) {}
}
