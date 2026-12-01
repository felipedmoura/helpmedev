<?php

namespace App\Enums\Content;

use App\Enums\Concerns\Collectable;

/**
 * Why a run failed. Stored instead of exception messages so no URL, credential or payload fragment is persisted.
 */
enum IngestionErrorCode: string
{
    use Collectable;

    case NetkitUnavailable = 'netkit_unavailable';
    case SourceUnavailable = 'source_unavailable';
    case HostNotAllowed = 'host_not_allowed';
    case ResponseTooLarge = 'response_too_large';
    case UnsupportedContent = 'unsupported_content';
    case RateLimited = 'rate_limited';
    case Unauthorized = 'unauthorized';
    case SourceError = 'source_error';
    case InvalidPayload = 'invalid_payload';
    case Unexpected = 'unexpected';
}
