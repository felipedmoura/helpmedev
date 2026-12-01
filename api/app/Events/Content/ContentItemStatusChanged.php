<?php

namespace App\Events\Content;

use App\Enums\Content\ContentStatus;
use App\Models\ContentItem;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;

/**
 * A person (through `content:review`) or maintenance moved an item between states. Automatic publication on
 * discovery is not an event: it is the normal flow and is counted by the ingestion run.
 */
final readonly class ContentItemStatusChanged implements ShouldDispatchAfterCommit
{
    public function __construct(
        public ContentItem $item,
        public ContentStatus $old,
        public ContentStatus $new,
    ) {}
}
