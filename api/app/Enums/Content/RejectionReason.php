<?php

namespace App\Enums\Content;

use App\Enums\Concerns\Collectable;

enum RejectionReason: string
{
    use Collectable;

    case InvalidUrl = 'invalid_url';
    case MissingTitle = 'missing_title';
    /** The deterministic classifier found no topic: not about software. */
    case OffTopic = 'off_topic';
    case LowQuality = 'low_quality';
    case Manual = 'manual';
}
