<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Exceptions;

use HelpMeDev\Laravel\Network\Enums\ApiErrorCode;

/** HTTP 429: the per-IP budget of the tool is spent. */
final class RateLimitedException extends HelpMeDevException
{
    public function __construct(string $message, public readonly ?int $retryAfterSeconds, ?string $requestId = null)
    {
        parent::__construct($message, 429, ApiErrorCode::RateLimited, $requestId);
    }
}
