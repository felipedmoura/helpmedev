<?php

namespace App\Data\Content;

use App\Enums\Content\ContentKind;
use Carbon\CarbonImmutable;

/**
 * A discovered item after sanitizing: plain text, a canonical URL and the hashes used to recognize it again.
 */
final readonly class NormalizedItem
{
    /**
     * @param list<string> $tags
     * @param array<string, int|float> $metrics
     */
    public function __construct(
        public ContentKind $kind,
        public string $externalId,
        public string $title,
        public ?string $summary,
        public string $url,
        public string $urlHash,
        public string $mentionUrl,
        public string $titleFingerprint,
        public string $contentHash,
        public ?CarbonImmutable $publishedAt,
        public ?string $author,
        public ?string $language,
        public array $tags,
        public array $metrics,
        public ?float $engagement,
    ) {}
}
