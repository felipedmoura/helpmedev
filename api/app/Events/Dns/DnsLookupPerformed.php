<?php

namespace App\Events\Dns;

use App\Enums\Dns\DnsRecordType;

/**
 * Dispatched after a DNS lookup is answered. Carries no hostname on purpose:
 * the queried name is user data and is not needed for auditing.
 */
final readonly class DnsLookupPerformed
{
    /**
     * @param list<DnsRecordType> $types
     */
    public function __construct(
        public array $types,
        public bool $cached,
        public int $durationMs,
    ) {}
}
