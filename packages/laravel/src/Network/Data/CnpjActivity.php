<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

/** A CNAE economic activity. */
final readonly class CnpjActivity
{
    public function __construct(public string $code, public string $description) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self((string) ($data['code'] ?? ''), (string) ($data['description'] ?? ''));
    }
}
