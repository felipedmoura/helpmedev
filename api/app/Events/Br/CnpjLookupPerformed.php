<?php

namespace App\Events\Br;

/**
 * Dispatched after a CNPJ lookup. Carries neither the CNPJ nor any company data.
 */
final readonly class CnpjLookupPerformed
{
    public function __construct(
        public string $outcome,
        public bool $cached,
    ) {}
}
