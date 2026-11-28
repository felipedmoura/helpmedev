<?php

namespace App\Http\Resources\ExternalResource;

use App\Enums\Locale;
use App\Models\ExternalResource;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\App;

/**
 * @property ExternalResource $resource
 */
final class ExternalResourceResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $locale = Locale::tryFrom(App::getLocale()) ?? Locale::fallback();

        return [
            'slug' => $this->resource->slug,
            'kind' => $this->resource->kind->value,
            'section' => $this->resource->kind->section()->value,
            'name' => $this->resource->name,
            'url' => $this->resource->url,
            'description' => $this->resource->descriptionFor($locale),
            'tags' => $this->resource->tags,
            'repository_url' => $this->resource->repository_url,
            'license' => $this->resource->license,
            'featured' => $this->resource->featured,
        ];
    }
}
