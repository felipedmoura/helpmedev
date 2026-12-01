<?php

namespace Database\Factories;

use App\Models\ContentItem;
use App\Models\ContentMention;
use App\Models\ContentSource;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ContentMention>
 */
final class ContentMentionFactory extends Factory
{
    protected $model = ContentMention::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'item_id' => ContentItem::factory(),
            'source_id' => ContentSource::factory(),
            'external_id' => Str::lower(Str::random(12)),
            'url' => 'https://blog.example.org/posts/'.Str::lower(Str::random(8)),
            'metrics' => [],
            'first_seen_at' => now()->subHour(),
            'last_seen_at' => now()->subHour(),
        ];
    }
}
