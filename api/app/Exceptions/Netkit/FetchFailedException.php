<?php

namespace App\Exceptions\Netkit;

use RuntimeException;

/**
 * Netkit is healthy but refused or could not complete the fetch: the host is not allow-listed, the source is
 * unreachable, answered too much data or a content type that is not JSON or XML. This is a property of one source,
 * never a reason to treat netkit itself as down (that is {@see NetkitUnavailableException}).
 *
 * It is internal to ingestion and never reaches an HTTP response, so it is not an ApiException.
 */
final class FetchFailedException extends RuntimeException
{
    /**
     * @param string $reason netkit error code: invalid_request, host_not_allowed, source_unavailable, response_too_large, unsupported_content_type.
     * @param string|null $detail For source_unavailable, why: blocked_address, dns_failed, connect_failed, tls_failed, timeout, too_many_redirects, request_failed.
     */
    public function __construct(
        public readonly string $reason,
        public readonly ?string $detail = null,
    ) {
        parent::__construct($detail === null ? $reason : "{$reason}: {$detail}");
    }
}
