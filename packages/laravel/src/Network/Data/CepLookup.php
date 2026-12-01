<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

use HelpMeDev\Laravel\Network\Enums\LookupOutcome;

/** Address of a Brazilian postal code, from BrasilAPI. */
final readonly class CepLookup
{
    public function __construct(
        public LookupOutcome $outcome,
        public string $cep,
        public bool $cached,
        public ?string $state,
        public ?string $city,
        public ?string $neighborhood,
        public ?string $street,
        public ?string $ibgeCity,
        public ?string $latitude,
        public ?string $longitude,
        public ?string $source,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self(
            LookupOutcome::from($data['outcome']),
            (string) $data['cep'],
            (bool) $data['cached'],
            $data['state'] ?? null,
            $data['city'] ?? null,
            $data['neighborhood'] ?? null,
            $data['street'] ?? null,
            $data['ibge_city'] ?? null,
            $data['latitude'] ?? null,
            $data['longitude'] ?? null,
            $data['source'] ?? null,
        );
    }

    public function found(): bool
    {
        return $this->outcome === LookupOutcome::Found;
    }
}
