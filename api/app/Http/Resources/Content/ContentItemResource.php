<?php

namespace App\Http\Resources\Content;

use App\Enums\Content\ContentTopic;
use App\Models\ContentItem;
use App\Models\ContentMention;
use App\Models\ContentSource;
use App\Services\Content\Taxonomy;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A discovered item as the public API shows it. The text is the source's own (never generated), the link goes to the
 * original and `sources` says who showed it, with the figures each reported. Scoring internals stay private; only a
 * 0-1 `quality` is exposed.
 *
 * @property ContentItem $resource
 */
final class ContentItemResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $item = $this->resource;
        $taxonomy = app(Taxonomy::class);

        return [
            'id' => $item->id,
            'title' => $item->title,
            'summary' => $item->summary,
            // The summary is what the source wrote, cut to length. It is never produced by this platform.
            'summary_origin' => $item->summary === null ? null : 'source',
            'url' => $item->url,
            'kind' => $item->kind->value,
            'kind_label' => $item->kind->label(),
            'topics' => array_map(static fn (string $topic): array => [
                'id' => $topic,
                'label' => ContentTopic::tryFrom($topic)?->label() ?? $topic,
            ], $item->topics),
            'technologies' => array_map(static fn (string $id): array => [
                'id' => $id,
                'name' => $taxonomy->technology($id)->name ?? $id,
            ], $item->technologies),
            'author' => $item->author,
            'language' => $item->language,
            // Null when the source gave no date: dates are never invented.
            'published_at' => $item->published_at?->toIso8601String(),
            'discovered_at' => $item->discovered_at->toIso8601String(),
            'quality' => round($item->quality_score, 2),
            'source' => $this->whenLoaded('primarySource', fn (): ?array => $item->primarySource instanceof ContentSource ? $this->source($item->primarySource) : null),
            'sources' => $this->whenLoaded('mentions', fn (): array => $item->mentions
                ->sortBy('first_seen_at')
                ->values()
                ->map(fn (ContentMention $mention): array => [
                    'source' => $mention->source instanceof ContentSource ? $this->source($mention->source) : null,
                    'url' => $mention->url,
                    'metrics' => (object) $mention->metrics,
                    'first_seen_at' => $mention->first_seen_at->toIso8601String(),
                ])
                ->all()),
        ];
    }

    /**
     * @return array{slug: string, name: string, homepage_url: string}
     */
    private function source(ContentSource $source): array
    {
        return ['slug' => $source->slug, 'name' => $source->name, 'homepage_url' => $source->homepage_url];
    }
}
