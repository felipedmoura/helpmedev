<?php

namespace Database\Factories;

use App\Enums\Content\ContentKind;
use App\Enums\Content\ContentStatus;
use App\Models\ContentItem;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ContentItem>
 */
final class ContentItemFactory extends Factory
{
    protected $model = ContentItem::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $slug = Str::lower(Str::random(12));
        $url = "https://blog.example.org/posts/{$slug}";
        $title = Str::headline("post {$slug}");

        return [
            'kind' => ContentKind::Article,
            'status' => ContentStatus::Published,
            'title' => $title,
            'summary' => "Summary of {$slug}.",
            'url' => $url,
            'url_hash' => hash('sha256', "blog.example.org/posts/{$slug}"),
            'title_fingerprint' => hash('sha256', Str::lower($title)),
            'content_hash' => hash('sha256', $title),
            'author' => null,
            'language' => 'en',
            'published_at' => now()->subHours(2),
            'discovered_at' => now()->subHour(),
            'topics' => [],
            'technologies' => [],
            'classification' => [],
            'quality_score' => 0.5,
            'score_breakdown' => [],
        ];
    }

    public function status(ContentStatus $status): self
    {
        return $this->state(['status' => $status]);
    }

    /**
     * @param list<string> $topics
     */
    public function withTopics(array $topics): self
    {
        return $this->state(['topics' => $topics]);
    }

    public function undated(): self
    {
        return $this->state(['published_at' => null]);
    }
}
