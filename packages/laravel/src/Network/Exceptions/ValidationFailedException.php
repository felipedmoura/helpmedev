<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Exceptions;

use HelpMeDev\Laravel\Network\Enums\ApiErrorCode;

/** HTTP 422: the input was rejected. Messages are localized by the request locale. */
final class ValidationFailedException extends HelpMeDevException
{
    /** @param  array<string, list<string>>  $errors  Field name to its messages. */
    public function __construct(string $message, public readonly array $errors, ?string $requestId = null)
    {
        parent::__construct($message, 422, ApiErrorCode::ValidationFailed, $requestId);
    }
}
