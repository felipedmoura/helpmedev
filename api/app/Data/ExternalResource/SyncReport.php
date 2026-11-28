<?php

namespace App\Data\ExternalResource;

final readonly class SyncReport
{
    public function __construct(
        public int $created,
        public int $updated,
        public int $unchanged,
        public int $deleted,
    ) {}
}
