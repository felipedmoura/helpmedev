<?php

namespace Database\Factories;

use App\Enums\Content\RunOutcome;
use App\Models\ContentSource;
use App\Models\IngestionRun;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<IngestionRun>
 */
final class IngestionRunFactory extends Factory
{
    protected $model = IngestionRun::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'source_id' => ContentSource::factory(),
            'started_at' => now()->subMinutes(5),
            'finished_at' => now()->subMinutes(5)->addSeconds(2),
            'outcome' => RunOutcome::Success,
            'fetched' => 10,
            'created' => 8,
            'merged_duplicates' => 1,
            'rejected' => 1,
            'quarantined' => 0,
            'duration_ms' => 2000,
        ];
    }
}
