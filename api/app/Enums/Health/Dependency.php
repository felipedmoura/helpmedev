<?php

namespace App\Enums\Health;

/**
 * Runtime dependencies reported by the readiness endpoint.
 */
enum Dependency: string
{
    case Cache = 'cache';
    /** Automated content collection (ADR 0031): sources that are working. */
    case Content = 'content';
    case Database = 'database';
    case Netkit = 'netkit';
    case Queue = 'queue';

    /**
     * A critical dependency being down makes the whole API unavailable.
     */
    public function isCritical(): bool
    {
        return $this === self::Cache;
    }
}
