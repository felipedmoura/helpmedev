<?php

namespace App\Data\Br;

use UnexpectedValueException;

final readonly class CepResult
{
    public const string FOUND = 'found';

    public const string NOT_FOUND = 'not_found';

    public function __construct(
        public string $outcome,
        public string $cep,
        public ?string $state,
        public ?string $city,
        public ?string $neighborhood,
        public ?string $street,
        public ?string $ibgeCity,
        public ?string $latitude,
        public ?string $longitude,
        public ?string $source,
        public bool $cached = false,
    ) {}

    public static function notFound(string $cep): self
    {
        return new self(self::NOT_FOUND, $cep, null, null, null, null, null, null, null, null);
    }

    /**
     * @param array<array-key, mixed> $payload netkit /v1/br/cep body
     *
     * @throws UnexpectedValueException
     */
    public static function fromNetkit(array $payload): self
    {
        $cep = Payload::text($payload, 'cep');

        if ($cep === null || Payload::text($payload, 'state') === null) {
            throw new UnexpectedValueException('Malformed netkit CEP payload.');
        }

        return new self(
            outcome: self::FOUND,
            cep: $cep,
            state: Payload::text($payload, 'state'),
            city: Payload::text($payload, 'city'),
            neighborhood: Payload::text($payload, 'neighborhood'),
            street: Payload::text($payload, 'street'),
            ibgeCity: Payload::text($payload, 'ibge_city'),
            latitude: Payload::text($payload, 'latitude'),
            longitude: Payload::text($payload, 'longitude'),
            source: Payload::text($payload, 'source'),
        );
    }

    public function asCached(): self
    {
        return new self(
            $this->outcome, $this->cep, $this->state, $this->city, $this->neighborhood, $this->street,
            $this->ibgeCity, $this->latitude, $this->longitude, $this->source, cached: true,
        );
    }
}
