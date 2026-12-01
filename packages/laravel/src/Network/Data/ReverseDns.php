<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

use HelpMeDev\Laravel\Network\Enums\DnsStatus;

final readonly class ReverseDns
{
    /** @param  list<ReverseName>  $names  At most 5. */
    public function __construct(
        public string $ip,
        public DnsStatus $status,
        public bool $cached,
        public int $durationMs,
        public array $names,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self(
            (string) $data['ip'],
            DnsStatus::from($data['status']),
            (bool) $data['cached'],
            (int) $data['duration_ms'],
            array_map(ReverseName::fromArray(...), array_values($data['names'])),
        );
    }
}
