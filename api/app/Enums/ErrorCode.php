<?php

namespace App\Enums;

/**
 * Stable, machine-readable error codes returned in the `code` field of error responses.
 */
enum ErrorCode: string
{
    case ValidationFailed = 'validation_failed';
    case NotFound = 'not_found';
    case MethodNotAllowed = 'method_not_allowed';
    case Conflict = 'conflict';
    case PayloadTooLarge = 'payload_too_large';
    case RateLimited = 'rate_limited';
    case HttpError = 'http_error';
    case ServiceUnavailable = 'service_unavailable';
    case InternalError = 'internal_error';

    /**
     * Localized, user-facing message for the current locale.
     */
    public function message(): string
    {
        return __("errors.{$this->value}");
    }
}
