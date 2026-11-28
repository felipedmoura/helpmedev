<?php

namespace App\Events\ExternalResource;

use App\Models\ExternalResource;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;

final readonly class ExternalResourceDeleted implements ShouldDispatchAfterCommit
{
    public function __construct(
        public ExternalResource $resource,
    ) {}
}
