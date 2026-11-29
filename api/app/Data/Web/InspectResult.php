<?php

namespace App\Data\Web;

use UnexpectedValueException;

final readonly class InspectResult
{
    /**
     * @param list<InspectHop> $hops
     */
    public function __construct(
        public string $url,
        public string $finalUrl,
        public array $hops,
        public int $durationMs,
        public bool $tooManyRedirects,
    ) {}

    /**
     * Builds the result from a netkit response payload (see services/netkit/api/openapi.yaml).
     *
     * @param array<array-key, mixed> $payload
     *
     * @throws UnexpectedValueException When the payload does not match the contract.
     */
    public static function fromNetkit(array $payload): self
    {
        $hops = $payload['hops'] ?? null;

        if (!is_string($payload['url'] ?? null) || !is_string($payload['final_url'] ?? null) || !is_int($payload['duration_ms'] ?? null) || !is_array($hops) || $hops === []) {
            throw new UnexpectedValueException('Malformed netkit web inspection payload.');
        }

        return new self(
            url: $payload['url'],
            finalUrl: $payload['final_url'],
            hops: array_values(array_map(
                static fn (mixed $hop): InspectHop => InspectHop::fromNetkit(is_array($hop) ? $hop : throw new UnexpectedValueException('Malformed netkit hop.')),
                $hops,
            )),
            durationMs: $payload['duration_ms'],
            tooManyRedirects: ($payload['too_many_redirects'] ?? false) === true,
        );
    }
}
