<?php

namespace App\Http\Resources\Meta;

use App\Data\Meta\ApiInfo;
use App\Enums\Locale;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property ApiInfo $resource
 */
final class ApiInfoResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'name' => $this->resource->name,
            'version' => $this->resource->version,
            'api_version' => $this->resource->apiVersion,
            'locale' => $this->resource->locale->value,
            'locales' => array_map(static fn (Locale $locale): string => $locale->value, $this->resource->locales),
            'documentation_url' => $this->resource->documentationUrl,
        ];
    }
}
