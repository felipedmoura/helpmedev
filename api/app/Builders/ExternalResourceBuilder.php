<?php

namespace App\Builders;

use App\Enums\ExternalResource\ResourceKind;
use App\Enums\ExternalResource\ResourceSection;
use App\Enums\Locale;
use App\Models\ExternalResource;
use Illuminate\Database\Eloquent\Builder;

/**
 * Query scopes for {@see ExternalResource}. Kept out of the model so queries
 * stay typed and reusable.
 *
 * @extends Builder<ExternalResource>
 */
final class ExternalResourceBuilder extends Builder
{
    public function inSection(ResourceSection $section): self
    {
        return $this->whereIn('kind', array_map(
            static fn (ResourceKind $kind): string => $kind->value,
            $section->kinds(),
        ));
    }

    public function ofKind(ResourceKind $kind): self
    {
        return $this->where('kind', $kind->value);
    }

    public function withTag(string $tag): self
    {
        return $this->whereJsonContains('tags', $tag);
    }

    /**
     * Case-insensitive match on name, tags and the description in the given
     * locale or English. User input is escaped so `%` and `_` match literally.
     */
    public function search(string $term, Locale $locale): self
    {
        $pattern = '%'.addcslashes(mb_strtolower($term), '\\%_').'%';

        return $this->where(static function (Builder $query) use ($pattern, $term, $locale): void {
            $query
                ->whereLike('name', $pattern)
                ->orWhereLike('description->'.Locale::fallback()->value, $pattern)
                ->orWhereLike('description->'.$locale->value, $pattern)
                ->orWhereJsonContains('tags', mb_strtolower($term));
        });
    }

    /** Featured first, then alphabetical: stable and predictable pagination. */
    public function ordered(): self
    {
        return $this->orderByDesc('featured')->orderBy('name')->orderBy('id');
    }
}
