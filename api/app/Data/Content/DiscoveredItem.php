<?php

namespace App\Data\Content;

use App\Enums\Content\ContentKind;
use Carbon\CarbonImmutable;

/**
 * What a connector found, exactly as the source described it. Text may still contain HTML or entities: the pipeline
 * treats every field as untrusted and normalizes it before anything is stored.
 */
final readonly class DiscoveredItem
{
    /**
     * @param string $externalId The source's own identifier; stable across runs.
     * @param string $url Where the content lives (the original).
     * @param list<string> $tags Source-provided categories, topics or labels.
     * @param array<string, int|float> $metrics Engagement as reported (points, comments, stars...).
     * @param float|null $engagement The metrics reduced to 0-1 by the connector, which knows their scale.
     * @param string|null $mentionUrl Where this source links the item, when that differs from `url` (a discussion).
     */
    public function __construct(
        public ContentKind $kind,
        public string $externalId,
        public string $title,
        public string $url,
        public ?string $summary = null,
        public ?CarbonImmutable $publishedAt = null,
        public ?string $author = null,
        public ?string $language = null,
        public array $tags = [],
        public array $metrics = [],
        public ?float $engagement = null,
        public ?string $mentionUrl = null,
    ) {}
}
