<?php

namespace App\Data\Content;

use App\Enums\Content\ContentStatus;
use App\Enums\Content\RejectionReason;

final readonly class PublicationDecision
{
    public function __construct(
        public ContentStatus $status,
        public ?RejectionReason $rejection = null,
    ) {}
}
