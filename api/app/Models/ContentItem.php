<?php

namespace App\Models;

use App\Builders\ContentItemBuilder;
use App\Enums\Content\ContentKind;
use App\Enums\Content\ContentStatus;
use App\Enums\Content\RejectionReason;
use Carbon\CarbonImmutable;
use Database\Factories\ContentItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Something discovered from the outside world (an article, a repository, a release, an advisory...), always linked
 * to its original URL and sources. Text fields come from the source; nothing here is generated.
 *
 * @property string $id UUIDv7
 * @property ContentKind $kind
 * @property ContentStatus $status
 * @property string $title
 * @property string|null $summary Plain text as given by the source.
 * @property string $url Canonical original URL.
 * @property string $url_hash
 * @property string $title_fingerprint
 * @property string $content_hash
 * @property string|null $author
 * @property string|null $language
 * @property CarbonImmutable|null $published_at Null when the source gave no date.
 * @property CarbonImmutable $discovered_at
 * @property list<string> $topics ContentTopic values.
 * @property list<string> $technologies Taxonomy technology ids.
 * @property array<string, mixed> $classification Evidence per topic.
 * @property float $quality_score 0-1.
 * @property array<string, mixed> $score_breakdown
 * @property RejectionReason|null $rejection_reason
 * @property string|null $primary_source_id
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 */
#[Fillable([
    'kind', 'status', 'title', 'summary', 'url', 'url_hash', 'title_fingerprint', 'content_hash', 'author', 'language',
    'published_at', 'discovered_at', 'topics', 'technologies', 'classification', 'quality_score', 'score_breakdown',
    'rejection_reason', 'primary_source_id',
])]
#[UseEloquentBuilder(ContentItemBuilder::class)]
#[UseFactory(ContentItemFactory::class)]
final class ContentItem extends Model
{
    /** @use HasFactory<ContentItemFactory> */
    use HasFactory;

    use HasUuids;

    protected function casts(): array
    {
        return [
            'kind' => ContentKind::class,
            'status' => ContentStatus::class,
            'published_at' => 'immutable_datetime',
            'discovered_at' => 'immutable_datetime',
            'topics' => 'array',
            'technologies' => 'array',
            'classification' => 'array',
            'quality_score' => 'float',
            'score_breakdown' => 'array',
            'rejection_reason' => RejectionReason::class,
            'created_at' => 'immutable_datetime',
            'updated_at' => 'immutable_datetime',
        ];
    }

    /**
     * @return BelongsTo<ContentSource, $this>
     */
    public function primarySource(): BelongsTo
    {
        return $this->belongsTo(ContentSource::class, 'primary_source_id');
    }

    /**
     * @return HasMany<ContentMention, $this>
     */
    public function mentions(): HasMany
    {
        return $this->hasMany(ContentMention::class, 'item_id');
    }
}
