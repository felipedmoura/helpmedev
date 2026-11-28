<?php

namespace App\Http\Resources\ExternalResource;

use App\Data\ExternalResource\Facets;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property Facets $resource
 */
final class FacetsResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'kinds' => array_map(static fn (array $facet): array => [
                'kind' => $facet['kind']->value,
                'section' => $facet['kind']->section()->value,
                'count' => $facet['count'],
            ], $this->resource->kinds),
            'tags' => $this->resource->tags,
        ];
    }
}
