<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Enums;

/** Error `code` values of the HelpMeDev API. */
enum ApiErrorCode: string
{
    case ValidationFailed = 'validation_failed';
    case NotFound = 'not_found';
    case MethodNotAllowed = 'method_not_allowed';
    case PayloadTooLarge = 'payload_too_large';
    case RateLimited = 'rate_limited';
    case HttpError = 'http_error';
    case ServiceUnavailable = 'service_unavailable';
    case InternalError = 'internal_error';
}
