<?php

namespace App\Enums\Content;

use App\Enums\Concerns\Collectable;

enum RunOutcome: string
{
    use Collectable;

    case Success = 'success';
    /** The source confirmed nothing changed (HTTP 304): a success that fetched nothing. */
    case NotModified = 'not_modified';
    case Failed = 'failed';

    public function isFailure(): bool
    {
        return $this === self::Failed;
    }
}
