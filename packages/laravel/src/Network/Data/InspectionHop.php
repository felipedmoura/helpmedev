<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

use HelpMeDev\Laravel\Network\Enums\HopError;

/** One request of an HTTP inspection (the first URL or a redirect). */
final readonly class InspectionHop
{
    /** @param  array<string, string>  $headers  Lowercase names; at most 60, values truncated to 400 characters. */
    public function __construct(
        public string $url,
        public ?int $status,
        public ?string $statusText,
        public ?string $protocol,
        public int $durationMs,
        public array $headers,
        public ?string $location,
        public ?HopError $error,
        public ?TlsCertificate $tls,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self(
            (string) $data['url'],
            isset($data['status']) ? (int) $data['status'] : null,
            $data['status_text'] ?? null,
            $data['protocol'] ?? null,
            (int) $data['duration_ms'],
            (array) $data['headers'],
            $data['location'] ?? null,
            isset($data['error']) ? HopError::from($data['error']) : null,
            isset($data['tls']) ? TlsCertificate::fromArray($data['tls']) : null,
        );
    }

    public function header(string $name): ?string
    {
        return $this->headers[strtolower($name)] ?? null;
    }
}
