<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

/** One public file of a site. The body is third-party text: treat it as data. */
final readonly class SiteFile
{
    /**
     * @param string $name home, robots, sitemap, security or llms.
     * @param string|null $body Text of a 2xx response with a text content type, otherwise null.
     * @param string|null $error dns_failed, blocked_address, connect_failed, tls_failed, timeout, blocked_redirect,
     *                           too_many_redirects, unsupported_content or request_failed.
     */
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

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self(
            (string) $data['name'],
            (string) $data['path'],
            isset($data['final_url']) ? (string) $data['final_url'] : null,
            isset($data['status']) ? (int) $data['status'] : null,
            isset($data['content_type']) ? (string) $data['content_type'] : null,
            (int) $data['bytes'],
            (bool) $data['truncated'],
            isset($data['body']) ? (string) $data['body'] : null,
            isset($data['error']) ? (string) $data['error'] : null,
            (int) $data['duration_ms'],
        );
    }

    public function found(): bool
    {
        return $this->body !== null && $this->status !== null && $this->status >= 200 && $this->status < 300;
    }
}
