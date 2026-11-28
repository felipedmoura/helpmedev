<?php

namespace App\Models;

use App\Builders\ExternalResourceBuilder;
use App\Enums\ExternalResource\ResourceKind;
use App\Enums\Locale;
use Carbon\CarbonImmutable;
use Database\Factories\ExternalResourceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * A curated external link: documentation, references, libraries, APIs and
 * projects. Content is maintained in database/data/resources.json and synced
 * with `php artisan resources:sync`.
 *
 * @property string $id UUIDv7
 * @property string $slug Stable identifier from the catalog file.
 * @property ResourceKind $kind
 * @property string $name
 * @property string $url
 * @property array<string, string> $description Locale code → text; `en` is always present.
 * @property list<string> $tags Lowercase keywords.
 * @property string|null $repository_url
 * @property string|null $license SPDX identifier.
 * @property bool $featured
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 */
#[Fillable(['slug', 'kind', 'name', 'url', 'description', 'tags', 'repository_url', 'license', 'featured'])]
#[UseEloquentBuilder(ExternalResourceBuilder::class)]
#[UseFactory(ExternalResourceFactory::class)]
final class ExternalResource extends Model
{
    /** @use HasFactory<ExternalResourceFactory> */
    use HasFactory;

    use HasUuids;

    protected function casts(): array
    {
        return [
            'kind' => ResourceKind::class,
            'description' => 'array',
            'tags' => 'array',
            'featured' => 'boolean',
            'created_at' => 'immutable_datetime',
            'updated_at' => 'immutable_datetime',
        ];
    }

    /** Description in the requested locale, falling back to English. */
    public function descriptionFor(Locale $locale): string
    {
        return $this->description[$locale->value] ?? $this->description[Locale::fallback()->value] ?? '';
    }
}
