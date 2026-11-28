<?php

namespace App\Events\ExternalResource;

use App\Models\ExternalResource;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;

/**
 * Catalog entries change only through the sync from the versioned catalog file,
 * so one event lists every changed attribute instead of one event per field.
 */
final readonly class ExternalResourceUpdated implements ShouldDispatchAfterCommit
{
    /**
     * @param list<string> $changed Attribute names.
     */
    public function __construct(
        public ExternalResource $resource,
        public array $changed,
    ) {}
}
