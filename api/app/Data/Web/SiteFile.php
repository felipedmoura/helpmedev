<?php

namespace App\Data\Web;

use UnexpectedValueException;

/**
 * Outcome of reading one public file of a site. The body is third-party text: it is passed on as data and never
 * interpreted by the API.
 */
final readonly class SiteFile
{
    public function __construct(
        public string $name,
        public string $path,
        public ?string $finalUrl,
        public ?int $status,
        public ?string $contentType,
        public int $bytes,
        public bool $truncated,
        public ?string $body,
        public ?string $error,
        public int $durationMs,
    ) {}

    /**
     * @param array<array-key, mixed> $payload
     *
     * @throws UnexpectedValueException
     */
    public static function fromNetkit(array $payload): self
    {
        if (!is_string($payload['name'] ?? null) || !is_string($payload['path'] ?? null) || !is_int($payload['bytes'] ?? null)
            || !is_bool($payload['truncated'] ?? null) || !is_int($payload['duration_ms'] ?? null)) {
            throw new UnexpectedValueException('Malformed netkit site file payload.');
        }

        return new self(
            name: $payload['name'],
            path: $payload['path'],
            finalUrl: is_string($payload['final_url'] ?? null) ? $payload['final_url'] : null,
            status: is_int($payload['status'] ?? null) ? $payload['status'] : null,
            contentType: is_string($payload['content_type'] ?? null) && $payload['content_type'] !== '' ? $payload['content_type'] : null,
            bytes: $payload['bytes'],
            truncated: $payload['truncated'],
            body: is_string($payload['body'] ?? null) && $payload['body'] !== '' ? $payload['body'] : null,
            error: is_string($payload['error'] ?? null) ? $payload['error'] : null,
            durationMs: $payload['duration_ms'],
        );
    }
}
