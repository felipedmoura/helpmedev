<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

use HelpMeDev\Laravel\Network\Enums\DnsRecordType;

final readonly class DnsLookup
{
    /** @param  list<DnsTypeResult>  $results  One per requested type, in canonical order. */
    public function __construct(
        public string $hostname,
        public bool $cached,
        public int $durationMs,
        public array $results,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self(
            (string) $data['hostname'],
            (bool) $data['cached'],
            (int) $data['duration_ms'],
            array_map(DnsTypeResult::fromArray(...), array_values($data['results'])),
        );
    }

    public function for(DnsRecordType $type): ?DnsTypeResult
    {
        foreach ($this->results as $result) {
            if ($result->type === $type) {
                return $result;
            }
        }

        return null;
    }

    /** @return list<string> Values of the records of a type (empty when none). */
    public function values(DnsRecordType $type): array
    {
        return array_map(fn (DnsRecord $record): string => $record->value, $this->for($type)->records ?? []);
    }
}
