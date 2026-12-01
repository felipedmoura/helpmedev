<?php

namespace App\Console\Commands\Content;

use App\Enums\Content\ContentStatus;
use App\Exceptions\Content\ItemNotReviewableException;
use App\Models\ContentItem;
use App\Services\Content\ContentReviewService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Throwable;

/**
 * The exceptional path. Everything clear-cut is published or rejected by the rules; this is for what they held back
 * (quarantined) or turned away (rejected, in case the classifier was wrong).
 */
#[Signature('content:review {id? : Item id} {--status=quarantined : With no id, list items in this state (quarantined or rejected)} {--publish : Publish the item} {--reject : Reject the item}')]
#[Description('List items held for review, and publish or reject one')]
final class ReviewContentCommand extends Command
{
    /**
     * @throws Throwable
     */
    public function handle(ContentReviewService $review): int
    {
        $id = $this->argument('id');

        if (!is_string($id)) {
            return $this->list();
        }

        if ($this->option('publish') === $this->option('reject')) {
            $this->error('Pass exactly one of --publish or --reject.');

            return self::FAILURE;
        }

        $item = ContentItem::query()->find($id);

        if ($item === null) {
            $this->error('No such item.');

            return self::FAILURE;
        }

        try {
            $item = $this->option('publish') ? $review->publish($item) : $review->reject($item);
        } catch (ItemNotReviewableException $e) {
            $this->error($e->getMessage().' Only quarantined and rejected items can be reviewed.');

            return self::FAILURE;
        }

        $this->info("Item {$item->id} is now {$item->status->value}.");

        return self::SUCCESS;
    }

    private function list(): int
    {
        $status = ContentStatus::tryFrom((string) $this->option('status'));

        if ($status === null || !$status->isReviewable()) {
            $this->error('--status must be quarantined or rejected.');

            return self::FAILURE;
        }

        $items = ContentItem::query()
            ->withStatus($status)
            ->with('primarySource:id,slug')
            ->top()
            ->limit(50)
            ->get();

        if ($items->isEmpty()) {
            $this->info("Nothing is {$status->value}.");

            return self::SUCCESS;
        }

        $this->table(
            ['Id', 'Source', 'Kind', 'Quality', 'Why', 'Topics', 'Title'],
            $items->map(static fn (ContentItem $item): array => [
                $item->id,
                $item->primarySource->slug ?? '',
                $item->kind->value,
                number_format($item->quality_score, 2),
                $item->rejection_reason->value ?? '',
                implode(',', $item->topics),
                mb_strimwidth($item->title, 0, 60, '…'),
            ])->all(),
        );

        $this->line('Decide with: content:review <id> --publish|--reject');

        return self::SUCCESS;
    }
}
