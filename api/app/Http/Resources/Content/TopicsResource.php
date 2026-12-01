<?php

namespace App\Http\Resources\Content;

use App\Data\Content\TopicsReport;
use App\Data\Content\TrendStat;
use App\Enums\Content\ContentTopic;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property TopicsReport $resource
 */
final class TopicsResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'generated_at' => $this->resource->generatedAt->toIso8601String(),
            'topics' => array_map(static fn (TrendStat $stat): array => [
                'id' => $stat->id,
                'label' => ContentTopic::tryFrom($stat->id)?->label() ?? $stat->id,
                'count' => $stat->count,
                'recent' => $stat->recent,
                'trend' => $stat->trend,
                'trending' => $stat->trending,
            ], $this->resource->topics),
            'technologies' => array_map(static fn (TrendStat $stat): array => [
                'id' => $stat->id,
                'name' => $stat->name ?? $stat->id,
                'count' => $stat->count,
                'recent' => $stat->recent,
                'trend' => $stat->trend,
                'trending' => $stat->trending,
            ], $this->resource->technologies),
        ];
    }
}
