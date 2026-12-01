<?php

namespace App\Http\Resources\Content;

use App\Models\ContentSource;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A source as the public sees it. Its configuration, schedule and credentials are not part of the contract.
 *
 * @property ContentSource $resource
 */
final class SourceResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'slug' => $this->resource->slug,
            'name' => $this->resource->name,
            'homepage_url' => $this->resource->homepage_url,
            'connector' => $this->resource->connector->value,
            'health' => $this->resource->health->value,
            'last_success_at' => $this->resource->last_success_at?->toIso8601String(),
            'published_items' => (int) ($this->resource->getAttribute('published_items') ?? 0),
        ];
    }
}
