<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Database\Factories\ContentMentionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One sighting of an item on one source, with the engagement that source reported at the time.
 *
 * @property string $id UUIDv7
 * @property string $item_id
 * @property string $source_id
 * @property string $external_id The source's own identifier for the item.
 * @property string $url URL as that source links it.
 * @property array<string, int|float> $metrics Points, comments, stars... as reported.
 * @property CarbonImmutable $first_seen_at
 * @property CarbonImmutable $last_seen_at
 */
#[Fillable(['item_id', 'source_id', 'external_id', 'url', 'metrics', 'first_seen_at', 'last_seen_at'])]
#[UseFactory(ContentMentionFactory::class)]
final class ContentMention extends Model
{
    /** @use HasFactory<ContentMentionFactory> */
    use HasFactory;

    use HasUuids;

    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'metrics' => 'array',
            'first_seen_at' => 'immutable_datetime',
            'last_seen_at' => 'immutable_datetime',
        ];
    }

    /**
     * @return BelongsTo<ContentItem, $this>
     */
    public function item(): BelongsTo
    {
        return $this->belongsTo(ContentItem::class, 'item_id');
    }

    /**
     * @return BelongsTo<ContentSource, $this>
     */
    public function source(): BelongsTo
    {
        return $this->belongsTo(ContentSource::class, 'source_id');
    }
}
