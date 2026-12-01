<?php

namespace App\Services\Content;

use App\Builders\ContentItemBuilder;
use App\Data\Content\PruneReport;
use App\Enums\Content\ContentStatus;
use App\Events\Content\ContentPruned;
use App\Models\ContentItem;
use App\Models\IngestionRun;
use Carbon\CarbonImmutable;

/**
 * Retention. Content does not pile up forever and nobody has to clean it: old items leave the public feed, rejected
 * ones are forgotten after a while and run history is kept for as long as it is useful for operations.
 */
final class ContentMaintenanceService
{
    public function prune(): PruneReport
    {
        $now = CarbonImmutable::now();

        // Public and waiting-for-review items age out of the feed; they stay stored (and their URLs stay known, so a
        // feed that still lists them does not bring them back).
        $archived = ContentItem::query()
            ->whereIn('status', [ContentStatus::Published->value, ContentStatus::Quarantined->value])
            ->whereRaw(ContentItemBuilder::EFFECTIVE_DATE.' < ?', [$now->subDays(max(1, (int) config('helpmedev.content.archive_after_days')))])
            ->update(['status' => ContentStatus::Archived->value]);

        $purgedItems = ContentItem::query()
            ->whereIn('status', [ContentStatus::Rejected->value, ContentStatus::Failed->value])
            ->where('updated_at', '<', $now->subDays(max(1, (int) config('helpmedev.content.purge_rejected_after_days'))))
            ->delete();

        $purgedRuns = IngestionRun::query()
            ->where('started_at', '<', $now->subDays(max(1, (int) config('helpmedev.content.run_retention_days'))))
            ->delete();

        $report = new PruneReport($archived, $purgedItems, $purgedRuns);

        event(new ContentPruned($report));

        return $report;
    }
}
