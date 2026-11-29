<?php

namespace App\Data\Br;

final readonly class BrAddress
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

    /**
     * @param array<array-key, mixed> $payload
     */
    public static function fromPayload(array $payload): self
    {
        return new self(
            Payload::text($payload, 'street'),
            Payload::text($payload, 'number'),
            Payload::text($payload, 'complement'),
            Payload::text($payload, 'district'),
            Payload::text($payload, 'city'),
            Payload::text($payload, 'state'),
            Payload::text($payload, 'cep'),
        );
    }

    public static function empty(): self
    {
        return new self(null, null, null, null, null, null, null);
    }
}
