<?php

namespace App\Data\Web;

use UnexpectedValueException;

final readonly class InspectHop
{
    /**
     * @param array<string, string> $headers Lowercase header names.
     */
    public function __construct(
        public string $url,
        public ?int $status,
        public ?string $statusText,
        public ?string $protocol,
        public int $durationMs,
        public array $headers,
        public ?string $location,
        public ?TlsInfo $tls,
        public ?string $error,
    ) {}

    /**
     * @param array<array-key, mixed> $payload
     *
     * @throws UnexpectedValueException
     */
    public static function fromNetkit(array $payload): self
    {
        if (!is_string($payload['url'] ?? null) || !is_int($payload['duration_ms'] ?? null)) {
            throw new UnexpectedValueException('Malformed netkit hop.');
        }

        $headers = [];

        foreach (is_array($payload['headers'] ?? null) ? $payload['headers'] : [] as $name => $value) {
            if (is_string($name) && is_string($value)) {
                $headers[$name] = $value;
            }
        }

        return new self(
            url: $payload['url'],
            status: is_int($payload['status'] ?? null) ? $payload['status'] : null,
            statusText: is_string($payload['status_text'] ?? null) ? $payload['status_text'] : null,
            protocol: is_string($payload['protocol'] ?? null) ? $payload['protocol'] : null,
            durationMs: $payload['duration_ms'],
            headers: $headers,
            location: is_string($payload['location'] ?? null) ? $payload['location'] : null,
            tls: is_array($payload['tls'] ?? null) ? TlsInfo::fromNetkit($payload['tls']) : null,
            error: is_string($payload['error'] ?? null) ? $payload['error'] : null,
        );
    }
}
