<?php

namespace App\Data\Dns;

use App\Enums\Dns\DnsLookupStatus;
use UnexpectedValueException;

final readonly class ReverseResult
{
    /**
     * @param list<array{name: string, confirmed: bool}> $names
     */
    public function __construct(
        public string $ip,
        public DnsLookupStatus $status,
        public array $names,
        public int $durationMs,
        public bool $cached,
    ) {}

    /**
     * @param array<array-key, mixed> $payload netkit /v1/dns/reverse body
     *
     * @throws UnexpectedValueException
     */
    public static function fromNetkit(array $payload, bool $cached): self
    {
        $status = is_string($payload['status'] ?? null) ? DnsLookupStatus::tryFrom($payload['status']) : null;

        if (!is_string($payload['ip'] ?? null) || $status === null || !is_int($payload['duration_ms'] ?? null) || !is_array($payload['names'] ?? null)) {
            throw new UnexpectedValueException('Malformed netkit reverse DNS payload.');
        }

        $names = [];

        foreach ($payload['names'] as $entry) {
            if (!is_array($entry) || !is_string($entry['name'] ?? null) || !is_bool($entry['confirmed'] ?? null)) {
                throw new UnexpectedValueException('Malformed netkit PTR name.');
            }

            $names[] = ['name' => $entry['name'], 'confirmed' => $entry['confirmed']];
        }

        return new self($payload['ip'], $status, $names, $payload['duration_ms'], $cached);
    }
}
