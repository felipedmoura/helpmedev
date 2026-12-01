<?php

namespace App\Enums\Content;

use App\Enums\Concerns\Collectable;

/**
 * Lifecycle of a content item. Only Published items are public.
 */
enum ContentStatus: string
{
    use Collectable;

    case Discovered = 'discovered';
    case Processing = 'processing';
    case Published = 'published';
    case Quarantined = 'quarantined';
    case Archived = 'archived';
    case Rejected = 'rejected';
    case Failed = 'failed';

    public function label(): string
    {
        return __("content.statuses.{$this->value}");
    }

    public function isPublic(): bool
    {
        return $this === self::Published;
    }

    /**
     * Whether a person reviewing the quarantine may still move the item.
     */
    public function isReviewable(): bool
    {
        return $this === self::Quarantined;
    }

    public function isFinal(): bool
    {
        return in_array($this, [self::Archived, self::Rejected, self::Failed], true);
    }
}
