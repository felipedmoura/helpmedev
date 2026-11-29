<?php

use App\Console\Commands\SyncRoadmapCommand;
use App\Data\Roadmap\UpsertData;
use App\Enums\Roadmap\RoadmapStatus;
use App\Events\Roadmap\RoadmapSynced;
use App\Events\Roadmap\RoadmapVoteChanged;
use App\Models\RoadmapItem;
use App\Models\RoadmapVote;
use App\Services\RoadmapService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;

uses(RefreshDatabase::class);

const VOTER = '3f9d2a64-1c7e-4b0a-9a55-0c2d6a1f8e11';
const OTHER_VOTER = '8a1e44d0-52f7-4c3b-b6d9-7e9a0f31c2aa';

/**
 * @param array<string, mixed> $overrides
 */
function roadmapItem(string $slug, RoadmapStatus $status = RoadmapStatus::Planned, array $overrides = []): RoadmapItem
{
    return RoadmapItem::query()->create([
        'slug' => $slug,
        'status' => $status,
        'title' => ['en' => "Title {$slug}", 'pt' => "Título {$slug}"],
        'summary' => ['en' => "Summary {$slug}"],
        'tags' => ['platform'],
        'position' => 0,
        ...$overrides,
    ]);
}

it('lists items in column order with localized text and vote counts', function () {
    roadmapItem('done-old', RoadmapStatus::Done, ['shipped_on' => '2026-01-01']);
    roadmapItem('done-new', RoadmapStatus::Done, ['shipped_on' => '2026-06-01']);
    roadmapItem('idea-a', RoadmapStatus::Idea);
    roadmapItem('planned-b', RoadmapStatus::Planned, ['position' => 1]);
    $planned = roadmapItem('planned-a', RoadmapStatus::Planned, ['position' => 1]);
    roadmapItem('doing', RoadmapStatus::InProgress);
    app(RoadmapService::class)->vote($planned, VOTER);
    app(RoadmapService::class)->vote($planned, OTHER_VOTER);

    $response = $this->getJson('/api/v1/roadmap', ['Accept-Language' => 'pt'])->assertOk();

    expect(array_column($response->json('data'), 'slug'))->toBe(['idea-a', 'planned-a', 'planned-b', 'doing', 'done-new', 'done-old']);
    $response
        ->assertJsonPath('data.1.title', 'Título planned-a')
        ->assertJsonPath('data.1.summary', 'Summary planned-a') // falls back to English
        ->assertJsonPath('data.1.votes', 2)
        ->assertJsonPath('data.1.votable', true)
        ->assertJsonPath('data.4.shipped_on', '2026-06-01')
        ->assertJsonPath('data.4.votable', false);
});

it('counts a voter once per item and lets them undo it', function () {
    Event::fake([RoadmapVoteChanged::class]);
    $item = roadmapItem('idea-a', RoadmapStatus::Idea);

    $this->postJson("/api/v1/roadmap/{$item->slug}/votes", ['voter' => VOTER])->assertOk()->assertJsonPath('data.votes', 1);
    $this->postJson("/api/v1/roadmap/{$item->slug}/votes", ['voter' => strtoupper(VOTER)])->assertOk()->assertJsonPath('data.votes', 1);
    $this->postJson("/api/v1/roadmap/{$item->slug}/votes", ['voter' => OTHER_VOTER])->assertOk()->assertJsonPath('data.votes', 2);

    $this->deleteJson("/api/v1/roadmap/{$item->slug}/votes", ['voter' => VOTER])->assertOk()->assertJsonPath('data.votes', 1);
    $this->deleteJson("/api/v1/roadmap/{$item->slug}/votes", ['voter' => VOTER])->assertOk()->assertJsonPath('data.votes', 1);

    // Repeating a vote or an undo changes nothing, so it is not audited either.
    Event::assertDispatchedTimes(RoadmapVoteChanged::class, 3);
});

it('stores only a keyed hash of the voter id and audits without identifiers', function () {
    Event::fake([RoadmapVoteChanged::class]);
    $item = roadmapItem('idea-a', RoadmapStatus::Idea);

    $this->postJson("/api/v1/roadmap/{$item->slug}/votes", ['voter' => VOTER])->assertOk();

    $stored = RoadmapVote::query()->firstOrFail();

    expect($stored->voter_hash)->toHaveLength(64)
        ->and($stored->voter_hash)->not->toBe(VOTER)
        ->and($stored->voter_hash)->toBe(hash_hmac('sha256', VOTER, (string) config('app.key')))
        ->and(array_keys($stored->getAttributes()))->toEqualCanonicalizing(['id', 'roadmap_item_id', 'voter_hash', 'created_at']);

    Event::assertDispatched(RoadmapVoteChanged::class, fn (RoadmapVoteChanged $event) => $event->added === true
        && $event->status === RoadmapStatus::Idea
        && !in_array(VOTER, get_object_vars($event), true));
});

it('refuses votes on shipped items, unknown items and malformed voters', function () {
    $done = roadmapItem('shipped', RoadmapStatus::Done, ['shipped_on' => '2026-01-01']);
    $open = roadmapItem('open');

    $this->postJson("/api/v1/roadmap/{$done->slug}/votes", ['voter' => VOTER])->assertStatus(409)->assertJsonPath('code', 'conflict');
    $this->deleteJson("/api/v1/roadmap/{$done->slug}/votes", ['voter' => VOTER])->assertStatus(409);
    $this->postJson('/api/v1/roadmap/missing/votes', ['voter' => VOTER])->assertNotFound();
    $this->postJson("/api/v1/roadmap/{$open->slug}/votes", ['voter' => 'not-a-uuid'])->assertUnprocessable()->assertJsonValidationErrors('voter');
    $this->postJson("/api/v1/roadmap/{$open->slug}/votes", [])->assertUnprocessable()->assertJsonValidationErrors('voter');

    expect(RoadmapVote::query()->count())->toBe(0);
});

it('rate limits votes per client', function () {
    $item = roadmapItem('open');
    $limit = (int) config('helpmedev.rate_limits.roadmap_vote');

    for ($i = 0; $i < $limit; $i++) {
        $this->postJson("/api/v1/roadmap/{$item->slug}/votes", ['voter' => VOTER])->assertOk();
    }

    $this->postJson("/api/v1/roadmap/{$item->slug}/votes", ['voter' => VOTER])->assertTooManyRequests();
});

it('syncs the roadmap file, keeping the votes of surviving items', function () {
    Event::fake([RoadmapSynced::class]);
    $entry = static fn (string $slug, string $status = 'planned', string $title = 'T'): array => [
        'slug' => $slug, 'status' => $status, 'title' => ['en' => $title], 'summary' => ['en' => 'S'], 'tags' => ['x'],
        ...($status === 'done' ? ['shipped_on' => '2026-02-03'] : []),
    ];
    $file = tempnam(sys_get_temp_dir(), 'roadmap');

    file_put_contents($file, json_encode([$entry('keep'), $entry('drop')]));
    $this->artisan('roadmap:sync', ['--path' => $file])->expectsOutputToContain('2 created, 0 updated, 0 unchanged, 0 deleted')->assertSuccessful();

    app(RoadmapService::class)->vote(RoadmapItem::query()->where('slug', 'keep')->firstOrFail(), VOTER);
    app(RoadmapService::class)->vote(RoadmapItem::query()->where('slug', 'drop')->firstOrFail(), VOTER);

    file_put_contents($file, json_encode([$entry('keep', title: 'Renamed'), $entry('new', 'done')]));
    $this->artisan('roadmap:sync', ['--path' => $file])->expectsOutputToContain('1 created, 1 updated, 0 unchanged, 1 deleted')->assertSuccessful();
    $this->artisan('roadmap:sync', ['--path' => $file])->expectsOutputToContain('0 created, 0 updated, 2 unchanged, 0 deleted')->assertSuccessful();

    expect(RoadmapItem::query()->pluck('slug')->sort()->values()->all())->toBe(['keep', 'new'])
        ->and(RoadmapVote::query()->count())->toBe(1)
        ->and(RoadmapItem::query()->where('slug', 'new')->firstOrFail()->shipped_on?->toDateString())->toBe('2026-02-03');

    Event::assertDispatched(RoadmapSynced::class, 3);
    unlink($file);
});

it('rejects an invalid roadmap file without touching the database', function (array $entries, string $message) {
    $file = tempnam(sys_get_temp_dir(), 'roadmap');
    file_put_contents($file, json_encode($entries));

    $this->artisan('roadmap:sync', ['--path' => $file])->expectsOutputToContain($message)->assertFailed();

    expect(RoadmapItem::query()->count())->toBe(0);
    unlink($file);
})->with([
    'done without a date' => [[['slug' => 'a', 'status' => 'done', 'title' => ['en' => 'T'], 'summary' => ['en' => 'S'], 'tags' => []]], 'shipped on'],
    'unknown status' => [[['slug' => 'a', 'status' => 'later', 'title' => ['en' => 'T'], 'summary' => ['en' => 'S'], 'tags' => []]], 'status'],
    'missing english title' => [[['slug' => 'a', 'status' => 'idea', 'title' => ['pt' => 'T'], 'summary' => ['en' => 'S'], 'tags' => []]], 'title.en'],
    'bad slug' => [[['slug' => 'Bad Slug', 'status' => 'idea', 'title' => ['en' => 'T'], 'summary' => ['en' => 'S'], 'tags' => []]], 'slug'],
    'duplicate slugs' => [[
        ['slug' => 'a', 'status' => 'idea', 'title' => ['en' => 'T'], 'summary' => ['en' => 'S'], 'tags' => []],
        ['slug' => 'a', 'status' => 'idea', 'title' => ['en' => 'T'], 'summary' => ['en' => 'S'], 'tags' => []],
    ], 'duplicate'],
    'http issue link' => [[['slug' => 'a', 'status' => 'idea', 'title' => ['en' => 'T'], 'summary' => ['en' => 'S'], 'tags' => [], 'issue_url' => 'http://x.dev']], 'issue url'],
]);

it('ships a valid roadmap file with every locale', function () {
    $entries = json_decode((string) file_get_contents(database_path('data/roadmap.json')), true, 512, JSON_THROW_ON_ERROR);

    expect($entries)->not->toBeEmpty();

    foreach ($entries as $entry) {
        $validator = validator($entry, UpsertData::rules());

        expect($validator->fails())->toBeFalse(json_encode($validator->errors()->all()))
            ->and(array_keys($entry['title']))->toEqualCanonicalizing(['en', 'pt', 'es', 'fr'])
            ->and(array_keys($entry['summary']))->toEqualCanonicalizing(['en', 'pt', 'es', 'fr']);
    }

    expect(SyncRoadmapCommand::class)->toBeString();
});
