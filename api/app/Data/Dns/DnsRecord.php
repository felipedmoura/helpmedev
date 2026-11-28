<?php

namespace App\Data\Dns;

final readonly class DnsRecord
{
    /**
     * @param string $value Record data as presented by the resolver.
     * @param int|null $priority Only set for MX records.
     */
    public function __construct(
        public string $value,
        public ?int $priority = null,
    ) {}
}
