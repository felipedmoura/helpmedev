<?php

namespace App\Data\Netkit;

/**
 * An allow-listed GET for netkit's `POST /v1/fetch` (ADR 0032). The credential, when present, is sent only to the
 * host in `url`; netkit drops it if a redirect changes host.
 */
final readonly class FetchData
{
    /**
     * @param list<string> $allowedHosts Exact hostnames the request, and every redirect, may use.
     */
    public function __construct(
        public string $url,
        public array $allowedHosts,
        public ?string $accept = null,
        public ?string $authorization = null,
        public ?string $ifNoneMatch = null,
        public ?string $ifModifiedSince = null,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function toNetkit(): array
    {
        $headers = array_filter([
            'authorization' => $this->authorization,
            'if_none_match' => $this->ifNoneMatch,
            'if_modified_since' => $this->ifModifiedSince,
        ], static fn (?string $value): bool => $value !== null && $value !== '');

        return array_filter([
            'url' => $this->url,
            'allowed_hosts' => $this->allowedHosts,
            'accept' => $this->accept,
            'headers' => $headers === [] ? null : $headers,
        ], static fn (mixed $value): bool => $value !== null);
    }
}
