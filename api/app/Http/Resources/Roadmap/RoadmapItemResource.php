<?php

namespace App\Http\Resources\Roadmap;

use App\Enums\Locale;
use App\Models\RoadmapItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\App;

/**
 * @property RoadmapItem $resource
 */
final class RoadmapItemResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $locale = Locale::tryFrom(App::getLocale()) ?? Locale::fallback();

        return [
            'slug' => $this->resource->slug,
            'status' => $this->resource->status->value,
            'title' => $this->resource->titleFor($locale),
            'summary' => $this->resource->summaryFor($locale),
            'tags' => $this->resource->tags,
            'issue_url' => $this->resource->issue_url,
            'shipped_on' => $this->resource->shipped_on?->toDateString(),
            'votes' => (int) $this->resource->votes_count,
            'votable' => $this->resource->status->acceptsVotes(),
        ];
    }
}
