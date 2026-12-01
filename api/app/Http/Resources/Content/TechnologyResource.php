<?php

namespace App\Http\Resources\Content;

use App\Data\Content\Technology;
use App\Data\Content\TechnologyProfile;
use App\Enums\Content\ContentTopic;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property TechnologyProfile $resource
 */
final class TechnologyResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $profile = $this->resource;
        $ref = static fn (Technology $technology): array => ['id' => $technology->id, 'name' => $technology->name];

        return [
            ...$ref($profile->technology),
            'topics' => array_map(static fn (ContentTopic $topic): array => ['id' => $topic->value, 'label' => $topic->label()], $profile->technology->topics),
            // Laravel builds on PHP: ordered nearest first, so a breadcrumb reads right to left.
            'builds_on' => array_map($ref, $profile->ancestors),
            'built_on_it' => array_map($ref, $profile->children),
            'related' => array_map(static fn (array $entry): array => [...$ref($entry['technology']), 'shared' => $entry['shared']], $profile->related),
            'items_30d' => $profile->items,
        ];
    }
}
