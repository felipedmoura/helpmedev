<?php

namespace App\Exceptions\Content;

use RuntimeException;

/**
 * `content-sources.json` is unreadable or an entry breaks its contract. Carries every problem found, so one run shows
 * them all.
 */
final class InvalidSourceCatalogException extends RuntimeException
{
    /**
     * @param list<string> $errors
     */
    public function __construct(public readonly array $errors)
    {
        parent::__construct(implode("\n", $errors));
    }
}
