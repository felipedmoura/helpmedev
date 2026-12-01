<?php

namespace App\Exceptions\Content;

use App\Enums\Content\IngestionErrorCode;
use RuntimeException;
use Throwable;

/**
 * A source could not be read in this run. Carries a stable code (what the run records) and, when the source asked
 * for it, how long to wait. Messages never include URLs or payload fragments.
 */
final class SourceFailedException extends RuntimeException
{
    public function __construct(
        public readonly IngestionErrorCode $errorCode,
        public readonly ?int $retryAfter = null,
        ?Throwable $previous = null,
    ) {
        parent::__construct($errorCode->value, previous: $previous);
    }
}
