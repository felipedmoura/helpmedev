<?php

namespace App\Data\Content;

final readonly class SourcesSyncReport
{
    public function __construct(
        public int $created,
        public int $updated,
        public int $unchanged,
        public int $disabled,
    ) {}
}
