<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

final readonly class DnsRecord
{
    /** @param  int|null  $priority  MX preference; null for other types. */
    public function __construct(public string $value, public ?int $priority) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self((string) $data['value'], isset($data['priority']) ? (int) $data['priority'] : null);
    }
}
