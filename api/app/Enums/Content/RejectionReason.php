<?php

namespace App\Enums\Content;

use App\Enums\Concerns\Collectable;

enum RejectionReason: string
{
    use Collectable;

    case InvalidUrl = 'invalid_url';
    case MissingTitle = 'missing_title';
    case LowQuality = 'low_quality';
    case Manual = 'manual';
}
