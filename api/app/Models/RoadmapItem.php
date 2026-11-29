<?php

namespace App\Models;

use App\Enums\Locale;
use App\Enums\Roadmap\RoadmapStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One card of the public roadmap. Content is maintained in database/data/roadmap.json and synced with
 * `php artisan roadmap:sync`; only the votes originate from visitors.
 *
 * @property string $id UUIDv7
 * @property string $slug Stable identifier from the roadmap file.
 * @property RoadmapStatus $status
 * @property array<string, string> $title Locale code → text; `en` is always present.
 * @property array<string, string> $summary Locale code → text; `en` is always present.
 * @property list<string> $tags
 * @property string|null $issue_url
 * @property int $position Order within a column (lower first).
 * @property CarbonImmutable|null $shipped_on
 * @property int|null $votes_count Present when loaded with `withCount('votes')`.
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 */
#[Fillable(['slug', 'status', 'title', 'summary', 'tags', 'issue_url', 'position', 'shipped_on'])]
final class RoadmapItem extends Model
{
    use HasUuids;

    protected function casts(): array
    {
        return [
            'status' => RoadmapStatus::class,
            'title' => 'array',
            'summary' => 'array',
            'tags' => 'array',
            'position' => 'integer',
            'shipped_on' => 'immutable_date',
            'created_at' => 'immutable_datetime',
            'updated_at' => 'immutable_datetime',
        ];
    }

    /**
     * @return HasMany<RoadmapVote, $this>
     */
    public function votes(): HasMany
    {
        return $this->hasMany(RoadmapVote::class);
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function titleFor(Locale $locale): string
    {
        return $this->title[$locale->value] ?? $this->title[Locale::fallback()->value] ?? '';
    }

    public function summaryFor(Locale $locale): string
    {
        return $this->summary[$locale->value] ?? $this->summary[Locale::fallback()->value] ?? '';
    }
}
