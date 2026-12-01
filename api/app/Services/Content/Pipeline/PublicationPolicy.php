<?php

namespace App\Services\Content\Pipeline;

use App\Data\Content\Classification;
use App\Data\Content\NormalizedItem;
use App\Data\Content\PublicationDecision;
use App\Data\Content\QualityScore;
use App\Enums\Content\ContentStatus;
use App\Enums\Content\RejectionReason;
use App\Models\ContentSource;
use Carbon\CarbonImmutable;

/**
 * Decides, without a person, whether an item is public. Clear cases are automatic; doubtful ones wait in quarantine
 * for the exceptional review (`content:review`) instead of reaching readers.
 *
 * - Rejected: nothing in it is about software (no topic), or its quality is far below the bar.
 * - Archived: it is already older than the feed keeps (a feed's back catalog on the first sync): known, so it is not
 *   rediscovered, but never shown.
 * - Quarantined: the source is not set to auto-publish or is not trusted enough, a time-sensitive item has no date
 *   (it could be years old), or quality is borderline.
 * - Published: everything else.
 */
final class PublicationPolicy
{
    public function decide(ContentSource $source, NormalizedItem $item, Classification $classification, QualityScore $score): PublicationDecision
    {
        $minimum = (float) config('helpmedev.content.auto_publish_min_quality');

        if ($classification->isEmpty()) {
            return new PublicationDecision(ContentStatus::Rejected, RejectionReason::OffTopic);
        }

        $horizon = CarbonImmutable::now()->subDays(max(1, (int) config('helpmedev.content.archive_after_days')));

        if ($item->publishedAt !== null && $item->publishedAt->lessThan($horizon)) {
            return new PublicationDecision(ContentStatus::Archived);
        }

        if ($score->total < $minimum / 2) {
            return new PublicationDecision(ContentStatus::Rejected, RejectionReason::LowQuality);
        }

        $needsReview = !$source->auto_publish
            || $source->reliability < (int) config('helpmedev.content.review_below_reliability')
            || ($item->publishedAt === null && $item->kind->isTimeSensitive())
            || $score->total < $minimum;

        return new PublicationDecision($needsReview ? ContentStatus::Quarantined : ContentStatus::Published);
    }
}
