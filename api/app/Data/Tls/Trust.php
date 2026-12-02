<?php

namespace App\Data\Tls;

/**
 * Verdict of verifying the presented chain for the host with netkit's trust store.
 */
final readonly class Trust
{
    public function __construct(
        public bool $trusted,
        public bool $hostnameMatches,
        public ?string $verifyError,
    ) {}
}
