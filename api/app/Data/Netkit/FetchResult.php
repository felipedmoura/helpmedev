<?php

namespace App\Data\Netkit;

use UnexpectedValueException;

/**
 * What a source answered. Non-2xx statuses (304, 404, 429, 5xx) are results, not errors: the caller applies its own
 * backoff. `body` is empty unless the status is 2xx.
 */
final readonly class FetchResult
{
    public function __construct(
        public int $status,
        public string $finalUrl,
        public string $body,
        public ?string $contentType,
        public ?string $etag,
        public ?string $lastModified,
        public ?int $retryAfter,
        public ?int $rateLimitRemaining,
        public int $durationMs,
    ) {}

    public function isSuccessful(): bool
    {
        return $this->status >= 200 && $this->status < 300;
    }

    public function isNotModified(): bool
    {
        return $this->status === 304;
    }

    public function isRateLimited(): bool
    {
        return $this->status === 429;
    }

    public function isServerError(): bool
    {
        return $this->status >= 500;
    }

    /**
     * @param array<array-key, mixed> $payload netkit /v1/fetch body
     *
     * @throws UnexpectedValueException
     */
    public static function fromNetkit(array $payload): self
    {
        if (!is_int($payload['status'] ?? null) || !is_string($payload['body'] ?? null) || !is_string($payload['final_url'] ?? null)) {
            throw new UnexpectedValueException('Malformed netkit fetch payload.');
        }

        $text = static fn (string $key): ?string => is_string($payload[$key] ?? null) && $payload[$key] !== '' ? $payload[$key] : null;
        $number = static fn (string $key): ?int => is_int($payload[$key] ?? null) ? $payload[$key] : null;

        return new self(
            status: $payload['status'],
            finalUrl: $payload['final_url'],
            body: $payload['body'],
            contentType: $text('content_type'),
            etag: $text('etag'),
            lastModified: $text('last_modified'),
            retryAfter: $number('retry_after'),
            rateLimitRemaining: $number('rate_limit_remaining'),
            durationMs: $number('duration_ms') ?? 0,
        );
    }
}
