<?php

namespace App\Data\Br;

final readonly class CnpjActivity
{
    public function __construct(
        public string $code,
        public string $description,
    ) {}

    /**
     * @param array<array-key, mixed> $payload
     */
    public static function fromPayload(array $payload): ?self
    {
        $code = Payload::text($payload, 'code');

        return $code === null ? null : new self($code, Payload::text($payload, 'description') ?? '');
    }
}
