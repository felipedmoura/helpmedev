<?php

namespace App\Services\Content\Pipeline;

use App\Data\Content\NormalizedItem;
use App\Models\ContentItem;
use App\Models\ContentMention;
use App\Models\ContentSource;
use Carbon\CarbonImmutable;

/**
 * Recognizes an item that is already known, so the same story on two sources is one item with two mentions.
 *
 * Order, cheapest and most certain first: the source's own id, the canonical URL, the same title, and finally a title
 * so close to a recent one (same tokens, minus stopwords) that it is the same headline reworded.
 *
 * Create one per run: it keeps an in-memory index of recent titles for the fuzzy pass.
 */
final class Deduplicator
{
    /** How far back a reworded headline is considered the same story. */
    public const int WINDOW_DAYS = 7;

    public const float SIMILARITY_THRESHOLD = 0.85;

    private const int INDEX_LIMIT = 20000;

    /** @var array<string, list<string>>|null item id → title tokens */
    private ?array $recent = null;

    public function find(ContentSource $source, NormalizedItem $item): ?ContentItem
    {
        $mention = ContentMention::query()
            ->where('source_id', $source->id)
            ->where('external_id', $item->externalId)
            ->with('item')
            ->first();

        if ($mention?->item instanceof ContentItem) {
            return $mention->item;
        }

        $byUrl = ContentItem::query()->where('url_hash', $item->urlHash)->first();

        if ($byUrl instanceof ContentItem) {
            return $byUrl;
        }

        $recent = ContentItem::query()
            ->where('title_fingerprint', $item->titleFingerprint)
            ->where('discovered_at', '>=', CarbonImmutable::now()->subDays(self::WINDOW_DAYS))
            ->first();

        return $recent instanceof ContentItem ? $recent : $this->findSimilar($item);
    }

    /** Makes an item created in this run visible to the fuzzy pass of the next ones. */
    public function remember(ContentItem $item): void
    {
        $this->recent();
        $this->recent[$item->id] = TitleTokens::of($item->title);
    }

    private function findSimilar(NormalizedItem $item): ?ContentItem
    {
        $tokens = TitleTokens::of($item->title);

        // Titles of a word or two are too ambiguous to merge on similarity alone.
        if (count($tokens) < 4) {
            return null;
        }

        foreach ($this->recent() as $id => $known) {
            if (TitleTokens::similarity($tokens, $known) >= self::SIMILARITY_THRESHOLD) {
                return ContentItem::query()->find($id);
            }
        }

        return null;
    }

    /**
     * @return array<string, list<string>>
     */
    private function recent(): array
    {
        if ($this->recent === null) {
            $this->recent = [];

            $rows = ContentItem::query()
                ->where('discovered_at', '>=', CarbonImmutable::now()->subDays(self::WINDOW_DAYS))
                ->orderByDesc('discovered_at')
                ->limit(self::INDEX_LIMIT)
                ->get(['id', 'title']);

            foreach ($rows as $row) {
                $this->recent[$row->id] = TitleTokens::of($row->title);
            }
        }

        return $this->recent;
    }
}
