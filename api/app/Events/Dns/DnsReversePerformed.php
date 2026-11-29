<?php

namespace App\Events\Dns;

use App\Enums\Dns\DnsLookupStatus;

/**
 * Dispatched after a reverse lookup. Carries no IP address: it is user data and is not needed for auditing.
 */
final readonly class DnsReversePerformed
{
    public function __construct(
        public DnsLookupStatus $status,
        public int $names,
        public bool $cached,
        public int $durationMs,
    ) {}
}
