<?php

namespace App\Services\Content;

use App\Enums\Content\ContentStatus;
use App\Enums\Content\RejectionReason;
use App\Events\Content\ContentItemStatusChanged;
use App\Exceptions\Content\ItemNotReviewableException;
use App\Models\ContentItem;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * The only way a person changes what is public: by deciding on an item the rules held back (quarantined) or turned
 * away (rejected, in case the classifier was wrong). It is deliberately small: the system is meant to need this
 * rarely.
 */
final class ContentReviewService
{
    /**
     * @throws ItemNotReviewableException
     * @throws Throwable
     */
    public function publish(ContentItem $item): ContentItem
    {
        return $this->setStatus($item, ContentStatus::Published, null);
    }

    /**
     * @throws ItemNotReviewableException
     * @throws Throwable
     */
    public function reject(ContentItem $item): ContentItem
    {
        return $this->setStatus($item, ContentStatus::Rejected, RejectionReason::Manual);
    }

    /**
     * @throws ItemNotReviewableException
     * @throws Throwable
     */
    public function setStatus(ContentItem $item, ContentStatus $status, ?RejectionReason $reason): ContentItem
    {
        if (!$item->status->isReviewable()) {
            throw new ItemNotReviewableException("Item {$item->id} is {$item->status->value}.");
        }

        if (($old = $item->status) === $status) {
            return $item;
        }

        DB::transaction(function () use ($item, $status, $reason): void {
            $item->status = $status;
            $item->rejection_reason = $reason;
            $item->saveOrFail();
        });

        event(new ContentItemStatusChanged($item, $old, $status));

        return $item;
    }
}
