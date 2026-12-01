<?php

namespace App\Builders;

use App\Enums\Content\ContentKind;
use App\Enums\Content\ContentStatus;
use App\Enums\Content\ContentTopic;
use App\Models\ContentItem;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;

/**
 * Query scopes for {@see ContentItem}.
 *
 * @extends Builder<ContentItem>
 */
final class ContentItemBuilder extends Builder
{
    /** Date an item is ordered and filtered by: published, or discovered when the source gave no date. */
    public const string EFFECTIVE_DATE = 'coalesce(published_at, discovered_at)';

    public function published(): self
    {
        return $this->where('status', ContentStatus::Published->value);
    }

    public function withStatus(ContentStatus $status): self
    {
        return $this->where('status', $status->value);
    }

    public function withTopic(ContentTopic $topic): self
    {
        return $this->whereJsonContains('topics', $topic->value);
    }

    /**
     * Items about at least one of the topics.
     *
     * @param list<ContentTopic> $topics
     */
    public function withAnyTopic(array $topics): self
    {
        return $this->where(static function (Builder $query) use ($topics): void {
            foreach ($topics as $topic) {
                $query->orWhereJsonContains('topics', $topic->value);
            }
        });
    }

    public function withTechnology(string $technology): self
    {
        return $this->whereJsonContains('technologies', $technology);
    }

    public function ofKind(ContentKind $kind): self
    {
        return $this->where('kind', $kind->value);
    }

    /** Items seen on the given source, whichever source discovered them first. */
    public function fromSource(string $slug): self
    {
        return $this->whereHas('mentions.source', static fn (Builder $query) => $query->where('slug', $slug));
    }

    public function since(CarbonInterface $moment): self
    {
        return $this->whereRaw(self::EFFECTIVE_DATE.' >= ?', [$moment]);
    }

    /**
     * Full-text match on title and summary. The query is parsed by Postgres' `websearch_to_tsquery`, which accepts
     * any user text (quotes, `-`, `or`) without raising syntax errors.
     */
    public function search(string $term): self
    {
        return $this->whereRaw("search_vector @@ websearch_to_tsquery('simple', ?)", [$term]);
    }

    /** Best text match first (title weighs more than summary), then newest. */
    public function relevant(string $term): self
    {
        return $this->orderByRaw("ts_rank(search_vector, websearch_to_tsquery('simple', ?)) desc", [$term])->recent();
    }

    /** Newest first; the id keeps pagination stable. */
    public function recent(): self
    {
        return $this->orderByRaw(self::EFFECTIVE_DATE.' desc')->orderByDesc('id');
    }

    /** Highest quality first, then newest. */
    public function top(): self
    {
        return $this->orderByDesc('quality_score')->recent();
    }
}
