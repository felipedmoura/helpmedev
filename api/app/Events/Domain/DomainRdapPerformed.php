<?php

namespace App\Events\Domain;

/**
 * Dispatched after a registration lookup. Carries neither the domain nor any registry data.
 */
final readonly class DomainRdapPerformed
{
    public function __construct(
        public string $outcome,
        public bool $cached,
    ) {}
}
