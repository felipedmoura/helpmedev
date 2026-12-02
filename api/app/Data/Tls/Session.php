<?php

namespace App\Data\Tls;

/**
 * What the default handshake negotiated.
 */
final readonly class Session
{
    public function __construct(
        public string $version,
        public string $cipherSuite,
        public ?string $alpn,
        public bool $ocspStapled,
    ) {}
}
