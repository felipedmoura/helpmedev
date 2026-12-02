<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Data;

final readonly class TlsSession
{
    public function __construct(
        public string $version,
        public string $cipherSuite,
        public ?string $alpn,
        public bool $ocspStapled,
    ) {}

    /** @param  array<string, mixed>  $data */
    public static function fromArray(array $data): self
    {
        return new self((string) $data['version'], (string) $data['cipher_suite'], isset($data['alpn']) ? (string) $data['alpn'] : null, (bool) $data['ocsp_stapled']);
    }
}
