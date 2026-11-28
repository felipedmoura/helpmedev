<?php

namespace App\Data\ExternalResource;

use App\Enums\ExternalResource\ResourceKind;

/**
 * Filter options with counts, for building the catalog UI.
 */
final readonly class Facets
{
    /**
     * @param list<array{kind: ResourceKind, count: int}> $kinds
     * @param list<array{tag: string, count: int}> $tags Most used first.
     */
    public function __construct(
        public array $kinds,
        public array $tags,
    ) {}
}
