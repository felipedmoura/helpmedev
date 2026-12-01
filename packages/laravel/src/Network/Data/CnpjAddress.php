<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

final readonly class CnpjAddress
{
    public function __construct(
        public ?string $street,
        public ?string $number,
        public ?string $complement,
        public ?string $district,
        public ?string $city,
        public ?string $state,
        public ?string $cep,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self(
            $data['street'] ?? null,
            $data['number'] ?? null,
            $data['complement'] ?? null,
            $data['district'] ?? null,
            $data['city'] ?? null,
            $data['state'] ?? null,
            $data['cep'] ?? null,
        );
    }
}
