<?php

namespace App\Models;

use App\Enums\Content\ConnectorType;
use App\Enums\Content\ContentTopic;
use App\Enums\Content\IngestionErrorCode;
use App\Enums\Content\SourceHealth;
use Carbon\CarbonImmutable;
use Database\Factories\ContentSourceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A place content is discovered from. Policy columns come from database/data/content-sources.json
 * (`content:sources-sync`); the runtime columns (cursor, health, failures, timestamps) belong to the ingestion
 * engine and are never overwritten by the sync.
 *
 * @property string $id UUIDv7
 * @property string $slug
 * @property ConnectorType $connector
 * @property string $name
 * @property string $homepage_url
 * @property array<string, mixed> $config Validated by the connector's own rules.
 * @property bool $enabled
 * @property bool $auto_publish
 * @property int $reliability 0-100: how far the source's items are trusted without review.
 * @property int $interval_minutes
 * @property list<string> $default_topics {@see ContentTopic} values.
 * @property array<string, mixed> $cursor Connector state between runs (ETag, last seen id or date).
 * @property SourceHealth $health
 * @property int $consecutive_failures
 * @property CarbonImmutable|null $last_attempt_at
 * @property CarbonImmutable|null $last_success_at
 * @property CarbonImmutable|null $next_run_at
 * @property IngestionErrorCode|null $last_error_code
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 */
#[Fillable(['slug', 'connector', 'name', 'homepage_url', 'config', 'enabled', 'auto_publish', 'reliability', 'interval_minutes', 'default_topics'])]
#[UseFactory(ContentSourceFactory::class)]
final class ContentSource extends Model
{
    /** @use HasFactory<ContentSourceFactory> */
    use HasFactory;

    use HasUuids;

    protected function casts(): array
    {
        return [
            'connector' => ConnectorType::class,
            'config' => 'array',
            'enabled' => 'boolean',
            'auto_publish' => 'boolean',
            'reliability' => 'integer',
            'interval_minutes' => 'integer',
            'default_topics' => 'array',
            'cursor' => 'array',
            'health' => SourceHealth::class,
            'consecutive_failures' => 'integer',
            'last_attempt_at' => 'immutable_datetime',
            'last_success_at' => 'immutable_datetime',
            'next_run_at' => 'immutable_datetime',
            'last_error_code' => IngestionErrorCode::class,
            'created_at' => 'immutable_datetime',
            'updated_at' => 'immutable_datetime',
        ];
    }

    /**
     * @return HasMany<ContentMention, $this>
     */
    public function mentions(): HasMany
    {
        return $this->hasMany(ContentMention::class, 'source_id');
    }

    /**
     * Items this source discovered first.
     *
     * @return HasMany<ContentItem, $this>
     */
    public function primaryItems(): HasMany
    {
        return $this->hasMany(ContentItem::class, 'primary_source_id');
    }

    /**
     * @return HasMany<IngestionRun, $this>
     */
    public function runs(): HasMany
    {
        return $this->hasMany(IngestionRun::class, 'source_id');
    }
}
