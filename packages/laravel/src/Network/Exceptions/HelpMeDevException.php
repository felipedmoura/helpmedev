<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Exceptions;

use HelpMeDev\Laravel\Network\Enums\ApiErrorCode;
use RuntimeException;

/** The API answered with an error, or could not be reached (`$apiCode` is then null and `$status` 0). */
class HelpMeDevException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly int $status = 0,
        public readonly ?ApiErrorCode $apiCode = null,
        public readonly ?string $requestId = null,
    ) {
        parent::__construct($message, $status);
    }
}
