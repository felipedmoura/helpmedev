<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

/** A board member. The masked CPF is never returned. */
final readonly class CnpjPartner
{
    public function __construct(
        public string $name,
        public ?string $role,
        public ?string $since,
        public ?string $ageRange,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self((string) $data['name'], $data['role'] ?? null, $data['since'] ?? null, $data['age_range'] ?? null);
    }
}
