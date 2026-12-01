<?php

namespace Database\Factories;

use App\Enums\Content\ConnectorType;
use App\Enums\Content\SourceHealth;
use App\Models\ContentSource;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ContentSource>
 */
final class ContentSourceFactory extends Factory
{
    protected $model = ContentSource::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $slug = 'source-'.Str::lower(Str::random(8));

        return [
            'slug' => $slug,
            'connector' => ConnectorType::Rss,
            'name' => Str::headline($slug),
            'homepage_url' => "https://{$slug}.example.org",
            'config' => ['feed_url' => "https://{$slug}.example.org/feed.xml"],
            'enabled' => true,
            'auto_publish' => true,
            'reliability' => 70,
            'interval_minutes' => 60,
            'default_topics' => [],
            'cursor' => [],
            'health' => SourceHealth::Unknown,
            'consecutive_failures' => 0,
        ];
    }

    public function disabled(): self
    {
        return $this->state(['enabled' => false]);
    }

    public function failing(int $failures = 3): self
    {
        return $this->state([
            'health' => SourceHealth::forFailures($failures),
            'consecutive_failures' => $failures,
        ]);
    }
}
