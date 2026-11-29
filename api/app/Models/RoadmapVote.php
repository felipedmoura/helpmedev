<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * An anonymous vote: a keyed hash of a browser-generated id. Never an IP, a user agent or a person (ADR 0020).
 *
 * @property int $id
 * @property string $roadmap_item_id
 * @property string $voter_hash HMAC-SHA256 of the voter id.
 * @property CarbonImmutable|null $created_at
 */
#[Fillable(['roadmap_item_id', 'voter_hash'])]
final class RoadmapVote extends Model
{
    public const UPDATED_AT = null;

    protected function casts(): array
    {
        return ['created_at' => 'immutable_datetime'];
    }

    /**
     * @return BelongsTo<RoadmapItem, $this>
     */
    public function item(): BelongsTo
    {
        return $this->belongsTo(RoadmapItem::class, 'roadmap_item_id');
    }
}
