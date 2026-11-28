<?php

namespace App\Exceptions;

use App\Enums\ErrorCode;
use RuntimeException;
use Throwable;

/**
 * Base for domain exceptions that map to a well-defined HTTP error response.
 */
abstract class ApiException extends RuntimeException
{
    public function __construct(?Throwable $previous = null)
    {
        parent::__construct($this->errorCode()->value, 0, $previous);
    }

    abstract public function errorCode(): ErrorCode;

    abstract public function status(): int;
}
