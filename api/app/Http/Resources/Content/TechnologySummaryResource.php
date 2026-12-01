<?php

namespace App\Http\Resources\Content;

use App\Data\Content\Technology;
use App\Enums\Content\ContentTopic;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property Technology $resource
 */
final class TechnologySummaryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'name' => $this->resource->name,
            'topics' => array_map(static fn (ContentTopic $topic): string => $topic->value, $this->resource->topics),
            'builds_on' => $this->resource->parents,
        ];
    }
}
