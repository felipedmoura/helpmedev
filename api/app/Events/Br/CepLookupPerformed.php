<?php

namespace App\Events\Br;

/**
 * Dispatched after a CEP lookup. Carries neither the CEP nor the address.
 */
final readonly class CepLookupPerformed
{
    public function __construct(
        public string $outcome,
        public bool $cached,
    ) {}
}
