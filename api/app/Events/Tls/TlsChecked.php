<?php

namespace App\Events\Tls;

/**
 * Dispatched after a TLS check. Carries neither the host nor any certificate field: both are user data.
 */
final readonly class TlsChecked
{
    public function __construct(
        public bool $failed,
        public ?bool $trusted,
        public int $durationMs,
    ) {}
}
