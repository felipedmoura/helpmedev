<?php

namespace App\Data\Dns;

use App\Enums\Dns\DnsLookupStatus;
use App\Enums\Dns\DnsRecordType;

/**
 * Resolution outcome for a single record type.
 */
final readonly class TypeResult
{
    /**
     * @param list<DnsRecord> $records Empty unless status is Ok.
     */
    public function __construct(
        public DnsRecordType $type,
        public DnsLookupStatus $status,
        public array $records,
    ) {}
}
