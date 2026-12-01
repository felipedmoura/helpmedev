<?php

namespace App\Services\Content\Pipeline;

use App\Data\Content\DiscoveredItem;
use App\Enums\Content\RejectionReason;

/**
 * First gate: an item without a usable title or a safe http(s) address is rejected before anything else runs.
 * Everything the connector returned is untrusted, so this checks shape, not trust.
 */
final class ItemValidator
{
    public function __construct(
        private readonly UrlCanonicalizer $urls,
        private readonly ContentNormalizer $normalizer,
    ) {}

    public function validate(DiscoveredItem $item): ?RejectionReason
    {
        if ($this->normalizer->plainText($item->title) === '') {
            return RejectionReason::MissingTitle;
        }

        if ($this->urls->canonicalize($item->url) === null) {
            return RejectionReason::InvalidUrl;
        }

        return null;
    }
}
