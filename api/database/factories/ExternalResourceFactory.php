<?php

namespace Database\Factories;

use App\Enums\ExternalResource\ResourceKind;
use App\Models\ExternalResource;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ExternalResource>
 */
final class ExternalResourceFactory extends Factory
{
    protected $model = ExternalResource::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $slug = 'resource-'.Str::lower(Str::random(10));

        return [
            'slug' => $slug,
            'kind' => ResourceKind::Library,
            'name' => Str::headline($slug),
            'url' => "https://{$slug}.example.org",
            'description' => ['en' => "Description of {$slug}."],
            'tags' => [],
            'repository_url' => null,
            'license' => null,
            'featured' => false,
        ];
    }
}
