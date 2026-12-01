<?php

namespace App\Models;

use App\Enums\Content\IngestionErrorCode;
use App\Enums\Content\RunOutcome;
use Carbon\CarbonImmutable;
use Database\Factories\IngestionRunFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Counters of one synchronization of one source. This table is what `content:status` and the dashboards read, so
 * it holds counts and a coded error, never URLs, payload fragments or exception messages.
 *
 * @property string $id UUIDv7
 * @property string $source_id
 * @property CarbonImmutable $started_at
 * @property CarbonImmutable|null $finished_at
 * @property RunOutcome $outcome
 * @property int $fetched Items the source returned.
 * @property int $created New items stored.
 * @property int $merged_duplicates Items that were already known (same item, another sighting).
 * @property int $rejected
 * @property int $quarantined
 * @property IngestionErrorCode|null $error_code
 * @property int $duration_ms
 */
#[Fillable(['source_id', 'started_at', 'finished_at', 'outcome', 'fetched', 'created', 'merged_duplicates', 'rejected', 'quarantined', 'error_code', 'duration_ms'])]
#[UseFactory(IngestionRunFactory::class)]
final class IngestionRun extends Model
{
    /** @use HasFactory<IngestionRunFactory> */
    use HasFactory;

    use HasUuids;

    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'started_at' => 'immutable_datetime',
            'finished_at' => 'immutable_datetime',
            'outcome' => RunOutcome::class,
            'fetched' => 'integer',
            'created' => 'integer',
            'merged_duplicates' => 'integer',
            'rejected' => 'integer',
            'quarantined' => 'integer',
            'error_code' => IngestionErrorCode::class,
            'duration_ms' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<ContentSource, $this>
     */
    public function source(): BelongsTo
    {
        return $this->belongsTo(ContentSource::class, 'source_id');
    }
}
