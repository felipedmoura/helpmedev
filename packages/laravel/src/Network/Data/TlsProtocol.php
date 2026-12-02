<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

final readonly class TlsProtocol
{
    public function __construct(
        public string $name,
        public bool $supported,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self((string) $data['name'], (bool) $data['supported']);
    }
}
