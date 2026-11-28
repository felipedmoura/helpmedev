<?php

namespace App\Enums\ExternalResource;

use App\Enums\Concerns\Collectable;

/**
 * Top-level areas of the catalog: references to learn from (Resources) and
 * building blocks to use (Discover).
 */
enum ResourceSection: string
{
    use Collectable;

    case Resources = 'resources';
    case Discover = 'discover';

    /**
     * @return list<ResourceKind>
     */
    public function kinds(): array
    {
        return array_values(array_filter(
            ResourceKind::cases(),
            fn (ResourceKind $kind): bool => $kind->section() === $this,
        ));
    }
}
