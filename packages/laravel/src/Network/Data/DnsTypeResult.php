<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

use HelpMeDev\Laravel\Network\Enums\DnsRecordType;
use HelpMeDev\Laravel\Network\Enums\DnsStatus;

/** The answer for one requested record type. */
final readonly class DnsTypeResult
{
    /** @param  list<DnsRecord>  $records */
    public function __construct(public DnsRecordType $type, public DnsStatus $status, public array $records) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self(
            DnsRecordType::from($data['type']),
            DnsStatus::from($data['status']),
            array_map(DnsRecord::fromArray(...), array_values($data['records'] ?? [])),
        );
    }
}
