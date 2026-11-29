<?php

namespace App\Data\Br;

/**
 * Board member (QSA) as published by the Receita Federal. netkit drops the masked CPF.
 */
final readonly class CnpjPartner
{
    public function __construct(
        public string $name,
        public ?string $role,
        public ?string $since,
        public ?string $ageRange,
    ) {}

    /**
     * @param array<array-key, mixed> $payload
     */
    public static function fromPayload(array $payload): ?self
    {
        $name = Payload::text($payload, 'name');

        return $name === null ? null : new self(
            $name,
            Payload::text($payload, 'role'),
            Payload::text($payload, 'since'),
            Payload::text($payload, 'age_range'),
        );
    }
}
