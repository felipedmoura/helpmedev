<?php

namespace App\Data\Dns;

use App\Enums\Dns\DnsRecordType;
use App\Http\Requests\Dns\LookupRequest;

/**
 * Validated input for a DNS lookup.
 */
final readonly class LookupData
{
    /**
     * @param string $hostname Lowercase ASCII hostname without trailing dot.
     * @param list<DnsRecordType> $types Unique record types, in canonical order.
     */
    public function __construct(
        public string $hostname,
        public array $types,
    ) {}

    public static function fromRequest(LookupRequest $request): self
    {
        $types = array_map(DnsRecordType::from(...), $request->types);

        return new self(
            hostname: $request->hostname,
            types: array_values(array_filter(
                DnsRecordType::cases(),
                static fn (DnsRecordType $type): bool => in_array($type, $types, true),
            )),
        );
    }

    /**
     * Deterministic fingerprint used as the cache key.
     */
    public function fingerprint(): string
    {
        $types = array_map(static fn (DnsRecordType $type): string => $type->value, $this->types);

        return hash('sha256', $this->hostname.'|'.implode(',', $types));
    }
}
