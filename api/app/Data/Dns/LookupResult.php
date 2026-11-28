<?php

namespace App\Data\Dns;

use App\Enums\Dns\DnsLookupStatus;
use App\Enums\Dns\DnsRecordType;
use UnexpectedValueException;

final readonly class LookupResult
{
    /**
     * @param list<TypeResult> $results One entry per requested type.
     * @param int $durationMs Time spent resolving upstream (not cache retrieval).
     * @param bool $cached Whether the result was served from cache.
     */
    public function __construct(
        public string $hostname,
        public array $results,
        public int $durationMs,
        public bool $cached,
    ) {}

    /**
     * Builds the result from a netkit response payload (see services/netkit/api/openapi.yaml).
     *
     * @param array<array-key, mixed> $payload
     *
     * @throws UnexpectedValueException When the payload does not match the contract.
     */
    public static function fromNetkit(array $payload, bool $cached): self
    {
        $hostname = $payload['hostname'] ?? null;
        $duration = $payload['duration_ms'] ?? null;
        $results = $payload['results'] ?? null;

        if (!is_string($hostname) || !is_int($duration) || !is_array($results)) {
            throw new UnexpectedValueException('Malformed netkit DNS lookup payload.');
        }

        return new self(
            hostname: $hostname,
            results: array_values(array_map(self::parseTypeResult(...), $results)),
            durationMs: $duration,
            cached: $cached,
        );
    }

    private static function parseTypeResult(mixed $result): TypeResult
    {
        $type = is_array($result) && is_string($result['type'] ?? null) ? DnsRecordType::tryFrom($result['type']) : null;
        $status = is_array($result) && is_string($result['status'] ?? null) ? DnsLookupStatus::tryFrom($result['status']) : null;

        if (!is_array($result) || $type === null || $status === null) {
            throw new UnexpectedValueException('Malformed netkit DNS type result.');
        }

        $records = is_array($result['records'] ?? null) ? $result['records'] : [];

        return new TypeResult(
            type: $type,
            status: $status,
            records: array_values(array_map(self::parseRecord(...), $records)),
        );
    }

    private static function parseRecord(mixed $record): DnsRecord
    {
        if (!is_array($record) || !is_string($record['value'] ?? null)) {
            throw new UnexpectedValueException('Malformed netkit DNS record.');
        }

        $priority = $record['priority'] ?? null;

        return new DnsRecord(
            value: $record['value'],
            priority: is_int($priority) ? $priority : null,
        );
    }
}
