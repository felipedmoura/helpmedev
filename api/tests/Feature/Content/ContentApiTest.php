<?php

use App\Enums\Content\ContentKind;
use App\Enums\Content\ContentStatus;
use App\Enums\Mcp\McpToolName;
use App\Enums\Mcp\McpToolOutcome;
use App\Events\Mcp\McpToolCalled;
use App\Models\ContentItem;
use App\Models\ContentMention;
use App\Models\ContentSource;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

uses(RefreshDatabase::class);

const CONTENT_URI = '/api/v1/content';

beforeEach(fn () => $this->travelTo('2026-12-01 12:00:00'));

/**
 * @param array<string, mixed> $attributes
 */
function publishedItem(array $attributes = [], ?ContentSource $source = null, array $metrics = []): ContentItem
{
    $item = ContentItem::factory()->create([...['primary_source_id' => $source?->id], ...$attributes]);

    if ($source !== null) {
        ContentMention::factory()->create(['item_id' => $item->id, 'source_id' => $source->id, 'metrics' => $metrics, 'url' => $item->url, 'first_seen_at' => $item->discovered_at, 'last_seen_at' => $item->discovered_at]);
    }

    return $item;
}

// ------------------------------------------------------------------ search

it('lists published items only, newest first, with the full contract', function () {
    $source = ContentSource::factory()->create(['slug' => 'laravel-news', 'name' => 'Laravel News', 'homepage_url' => 'https://laravel-news.com/']);
    $item = publishedItem([
        'title' => 'Laravel 13.44 adds queue improvements',
        'summary' => 'Workers retry failed jobs.',
        'url' => 'https://laravel-news.com/laravel-13-44',
        'kind' => ContentKind::Release,
        'topics' => ['frameworks', 'backend'],
        'technologies' => ['laravel', 'php'],
        'author' => 'Taylor',
        'language' => 'en',
        'published_at' => now()->subHours(2),
        'discovered_at' => now()->subHour(),
        'quality_score' => 0.7349,
        'classification' => ['frameworks' => ['score' => 3.0]],
        'score_breakdown' => ['total' => 0.7349],
    ], $source, ['points' => 120, 'comments' => 30]);

    foreach ([ContentStatus::Quarantined, ContentStatus::Rejected, ContentStatus::Archived, ContentStatus::Failed, ContentStatus::Discovered, ContentStatus::Processing] as $hidden) {
        publishedItem(['title' => "Hidden {$hidden->value}", 'status' => $hidden]);
    }

    $this->getJson(CONTENT_URI)
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0', [
            'id' => $item->id,
            'title' => 'Laravel 13.44 adds queue improvements',
            'summary' => 'Workers retry failed jobs.',
            'summary_origin' => 'source',
            'url' => 'https://laravel-news.com/laravel-13-44',
            'kind' => 'release',
            'kind_label' => 'Release',
            'topics' => [['id' => 'frameworks', 'label' => 'Frameworks'], ['id' => 'backend', 'label' => 'Backend']],
            'technologies' => [['id' => 'laravel', 'name' => 'Laravel'], ['id' => 'php', 'name' => 'PHP']],
            'author' => 'Taylor',
            'language' => 'en',
            'published_at' => '2026-12-01T10:00:00+00:00',
            'discovered_at' => '2026-12-01T11:00:00+00:00',
            'quality' => 0.73,
            'source' => ['slug' => 'laravel-news', 'name' => 'Laravel News', 'homepage_url' => 'https://laravel-news.com/'],
            'sources' => [[
                'source' => ['slug' => 'laravel-news', 'name' => 'Laravel News', 'homepage_url' => 'https://laravel-news.com/'],
                'url' => 'https://laravel-news.com/laravel-13-44',
                'metrics' => ['points' => 120, 'comments' => 30],
                'first_seen_at' => '2026-12-01T11:00:00+00:00',
            ]],
        ])
        ->assertJsonMissingPath('data.0.status')
        ->assertJsonMissingPath('data.0.url_hash')
        ->assertJsonMissingPath('data.0.content_hash')
        ->assertJsonMissingPath('data.0.classification')
        ->assertJsonMissingPath('data.0.score_breakdown')
        ->assertJsonMissingPath('data.0.primary_source_id')
        ->assertJsonMissingPath('data.0.rejection_reason');
});

it('orders by effective date and never invents a missing one', function () {
    publishedItem(['title' => 'Newest', 'published_at' => now()->subHour()]);
    publishedItem(['title' => 'Undated', 'published_at' => null, 'discovered_at' => now()->subHours(3)]);
    publishedItem(['title' => 'Oldest', 'published_at' => now()->subDays(2)]);

    $response = $this->getJson(CONTENT_URI)->assertOk();

    expect($response->json('data.*.title'))->toBe(['Newest', 'Undated', 'Oldest'])
        ->and($response->json('data.1.published_at'))->toBeNull();
});

it('filters by topic, kind, technology and source', function () {
    $blog = ContentSource::factory()->create(['slug' => 'blog-a']);
    $other = ContentSource::factory()->create(['slug' => 'blog-b']);
    publishedItem(['title' => 'Backend release', 'topics' => ['backend', 'apis'], 'technologies' => ['laravel'], 'kind' => ContentKind::Release], $blog);
    publishedItem(['title' => 'Frontend article', 'topics' => ['frontend'], 'technologies' => ['react']], $other);
    publishedItem(['title' => 'Security advisory', 'topics' => ['cybersecurity'], 'kind' => ContentKind::Advisory], $other);

    $titles = fn (string $query) => $this->getJson(CONTENT_URI.'?'.$query)->assertOk()->json('data.*.title');

    expect($titles('topic[]=backend'))->toBe(['Backend release'])
        ->and($titles('topic[]=backend&topic[]=frontend'))->toEqualCanonicalizing(['Backend release', 'Frontend article'])
        ->and($titles('topic=backend,cybersecurity'))->toEqualCanonicalizing(['Backend release', 'Security advisory'])
        ->and($titles('kind=advisory'))->toBe(['Security advisory'])
        ->and($titles('technology=react'))->toBe(['Frontend article'])
        ->and($titles('source=blog-b'))->toEqualCanonicalizing(['Frontend article', 'Security advisory'])
        ->and($titles('source=blog-a&topic[]=frontend'))->toBe([])
        ->and($titles('technology=nothing'))->toBe([]);
});

it('filters by a window back from now using the effective date', function () {
    publishedItem(['title' => 'Hours ago', 'published_at' => now()->subHours(5)]);
    publishedItem(['title' => 'Days ago', 'published_at' => now()->subDays(3)]);
    publishedItem(['title' => 'Undated but found today', 'published_at' => null, 'discovered_at' => now()->subHour()]);
    publishedItem(['title' => 'Long ago', 'published_at' => now()->subDays(40)]);

    $titles = fn (string $since) => $this->getJson(CONTENT_URI."?since={$since}")->assertOk()->json('data.*.title');

    expect($titles('24h'))->toBe(['Undated but found today', 'Hours ago'])
        ->and($titles('7d'))->toBe(['Undated but found today', 'Hours ago', 'Days ago'])
        ->and($titles('9999d'))->toHaveCount(4);
});

it('searches titles and summaries and defaults to relevance when there is a term', function () {
    publishedItem(['title' => 'Something else', 'summary' => 'Mentions postgres once, in passing.', 'published_at' => now()->subMinutes(5)]);
    publishedItem(['title' => 'Postgres internals', 'summary' => 'Other text.', 'published_at' => now()->subDays(1)]);
    publishedItem(['title' => 'Unrelated', 'summary' => 'Nothing here.']);

    $relevance = $this->getJson(CONTENT_URI.'?q=postgres')->assertOk()->json('data.*.title');
    $recent = $this->getJson(CONTENT_URI.'?q=postgres&sort=recent')->assertOk()->json('data.*.title');

    expect($relevance)->toBe(['Postgres internals', 'Something else'])
        ->and($recent)->toBe(['Something else', 'Postgres internals']);
});

it('sorts by quality, then recency', function () {
    publishedItem(['title' => 'Low', 'quality_score' => 0.2]);
    publishedItem(['title' => 'High old', 'quality_score' => 0.9, 'published_at' => now()->subDays(2)]);
    publishedItem(['title' => 'High new', 'quality_score' => 0.9, 'published_at' => now()->subHour()]);

    expect($this->getJson(CONTENT_URI.'?sort=top')->json('data.*.title'))->toBe(['High new', 'High old', 'Low']);
});

it('falls back to recent when relevance is asked without a term', function () {
    publishedItem(['title' => 'Only item']);

    $this->getJson(CONTENT_URI.'?sort=relevance')->assertOk()->assertJsonCount(1, 'data');
});

it('survives any search text', function (string $term) {
    publishedItem();

    $this->getJson(CONTENT_URI.'?'.http_build_query(['q' => $term]))->assertOk();
})->with(['"', '-', '(((', "'; drop table content_items; --", ':*', '&|!', str_repeat('a', 100), '%', '\\']);

it('paginates with a stable order and reports it', function () {
    foreach (range(1, 5) as $n) {
        publishedItem(['title' => "Item {$n}", 'published_at' => now()->subMinutes($n)]);
    }

    $first = $this->getJson(CONTENT_URI.'?per_page=2')->assertOk()->assertJsonPath('meta.total', 5)->assertJsonPath('meta.last_page', 3)->assertJsonPath('meta.per_page', 2);
    $second = $this->getJson(CONTENT_URI.'?per_page=2&page=2')->assertOk();
    $last = $this->getJson(CONTENT_URI.'?per_page=2&page=3')->assertOk();

    expect($first->json('data.*.title'))->toBe(['Item 1', 'Item 2'])
        ->and($second->json('data.*.title'))->toBe(['Item 3', 'Item 4'])
        ->and($last->json('data.*.title'))->toBe(['Item 5']);
});

it('rejects invalid parameters with localized messages', function (string $query, string $field) {
    $this->getJson(CONTENT_URI.'?'.$query, ['Accept-Language' => 'pt'])
        ->assertStatus(422)
        ->assertJsonValidationErrors($field);
})->with([
    'unknown topic' => ['topic[]=gardening', 'topic.0'],
    'too many topics' => ['topic[]=backend&topic[]=frontend&topic[]=devops&topic[]=apis&topic[]=databases&topic[]=cloud_computing', 'topic'],
    'unknown kind' => ['kind=meme', 'kind'],
    'bad technology' => ['technology=Not Valid!', 'technology'],
    'bad source' => ['source=UPPER', 'source'],
    'bad window' => ['since=yesterday', 'since'],
    'zero window' => ['since=0d', 'since'],
    'bad sort' => ['sort=popularity', 'sort'],
    'page size too large' => ['per_page=101', 'per_page'],
    'page zero' => ['page=0', 'page'],
    'term too long' => ['q='.'a'.str_repeat('b', 100), 'q'],
]);

it('answers validation errors in the requested language', function () {
    $this->getJson(CONTENT_URI.'?kind=meme&per_page=500', ['Accept-Language' => 'pt-BR'])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Os dados informados são inválidos.')
        ->assertJsonPath('errors.kind.0', 'O tipo selecionado é inválido.')
        ->assertJsonPath('errors.per_page.0', 'O campo tamanho da página não pode ser maior que 100.');
});

it('localizes labels by Accept-Language and says which language it answered', function () {
    publishedItem(['topics' => ['cybersecurity'], 'kind' => ContentKind::Advisory]);

    $this->getJson(CONTENT_URI, ['Accept-Language' => 'pt-BR'])
        ->assertOk()
        ->assertHeader('Content-Language', 'pt')
        ->assertJsonPath('data.0.topics.0', ['id' => 'cybersecurity', 'label' => 'Cibersegurança'])
        ->assertJsonPath('data.0.kind_label', 'Alerta de segurança');

    $this->getJson(CONTENT_URI, ['Accept-Language' => 'fr'])->assertJsonPath('data.0.topics.0.label', 'Cybersécurité');
});

it('can be cached by everyone for a minute, varies on language, and never caches an error', function () {
    publishedItem();

    $ok = $this->getJson(CONTENT_URI)->assertOk()->assertHeader('Cache-Control', 'max-age=60, public');
    $error = $this->getJson(CONTENT_URI.'?kind=meme')->assertStatus(422)->assertHeader('Cache-Control', 'no-cache, private');

    expect($ok->headers->get('Vary'))->toContain('Accept-Language')
        ->and($error->headers->get('Cache-Control'))->not->toContain('public');
});

it('rate limits per client', function () {
    config(['helpmedev.rate_limits.content' => 2]);

    $this->getJson(CONTENT_URI)->assertOk();
    $this->getJson(CONTENT_URI.'/topics')->assertOk();
    $this->getJson(CONTENT_URI)->assertTooManyRequests()->assertHeader('Retry-After')->assertJsonPath('code', 'rate_limited');
});

it('uses a fixed number of queries however many items it returns', function () {
    $source = ContentSource::factory()->create();
    $count = function (int $items) use ($source): int {
        ContentItem::query()->delete();
        foreach (range(1, $items) as $n) {
            publishedItem(['title' => "Item {$n}"], $source);
        }

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson(CONTENT_URI.'?per_page=50')->assertOk()->assertJsonCount($items, 'data');

        return count(DB::getQueryLog());
    };

    expect($count(12))->toBe($count(2));
});

// ------------------------------------------------------------------ topics

it('reports topics and technologies with real counts and whether they are rising', function () {
    // backend: 4 in the last 48h against a usual 2 -> rising. devops: 2 recent, too few to be a trend.
    foreach (range(1, 4) as $n) {
        publishedItem(['topics' => ['backend'], 'technologies' => ['laravel'], 'published_at' => now()->subHours($n * 5)]);
    }
    foreach (range(1, 7) as $n) {
        publishedItem(['topics' => ['backend'], 'technologies' => ['php'], 'published_at' => now()->subDays(2)->subHours($n * 20)]);
    }
    foreach (range(1, 2) as $n) {
        publishedItem(['topics' => ['devops'], 'technologies' => ['docker'], 'published_at' => now()->subHours($n)]);
    }
    // Outside every window, or not public: never counted.
    publishedItem(['topics' => ['frontend'], 'published_at' => now()->subDays(45)]);
    publishedItem(['topics' => ['databases'], 'status' => ContentStatus::Quarantined]);
    publishedItem(['topics' => ['apis'], 'status' => ContentStatus::Archived]);
    publishedItem(['topics' => ['frameworks'], 'published_at' => null, 'discovered_at' => now()->subDays(12)]);

    $json = $this->getJson(CONTENT_URI.'/topics')->assertOk()->json('data');
    $topics = collect($json['topics'])->keyBy('id');

    expect($json['generated_at'])->toBe('2026-12-01T12:00:00+00:00')
        ->and($topics->keys()->all())->toBe(['backend', 'devops', 'frameworks'])
        ->and($topics['backend'])->toBe(['id' => 'backend', 'label' => 'Backend', 'count' => 11, 'recent' => 4, 'trend' => 1.67, 'trending' => true])
        ->and($topics['devops'])->toMatchArray(['count' => 2, 'recent' => 2, 'trending' => false])
        ->and($topics['frameworks'])->toMatchArray(['count' => 1, 'recent' => 0, 'trend' => 1.0, 'trending' => false]);

    $technologies = collect($json['technologies'])->keyBy('id');

    // JSON has one number type: a trend of exactly 5.0 is written as 5.
    expect($technologies['laravel'])->toEqual(['id' => 'laravel', 'name' => 'Laravel', 'count' => 4, 'recent' => 4, 'trend' => 5, 'trending' => true])
        ->and($technologies['php']['name'])->toBe('PHP')
        ->and($technologies['php']['trending'])->toBeFalse();
});

it('says nothing it does not know', function () {
    $this->getJson(CONTENT_URI.'/topics')->assertOk()->assertJsonPath('data.topics', [])->assertJsonPath('data.technologies', []);
});

it('localizes topic labels and caches the aggregates for a minute', function () {
    publishedItem(['topics' => ['cybersecurity']]);

    $this->getJson(CONTENT_URI.'/topics', ['Accept-Language' => 'es'])->assertOk()->assertJsonPath('data.topics.0.label', 'Ciberseguridad')->assertHeader('Cache-Control', 'max-age=60, public');

    publishedItem(['topics' => ['cybersecurity']]);

    $this->getJson(CONTENT_URI.'/topics')->assertJsonPath('data.topics.0.count', 1);

    $this->travel(61)->seconds();

    $this->getJson(CONTENT_URI.'/topics')->assertJsonPath('data.topics.0.count', 2);
});

// ------------------------------------------------------------------ sources

it('lists the sources that are collecting, without anything about how', function () {
    $good = ContentSource::factory()->create(['slug' => 'good-blog', 'name' => 'Good Blog', 'homepage_url' => 'https://good.example.org/', 'health' => 'healthy', 'last_success_at' => now()->subMinutes(10), 'config' => ['feed_url' => 'https://secret.example.org/feed'], 'cursor' => ['etag' => 'abc'], 'last_error_code' => 'source_error']);
    ContentSource::factory()->disabled()->create(['slug' => 'off-blog']);

    publishedItem([], $good);
    publishedItem([], $good);
    publishedItem(['status' => ContentStatus::Quarantined], $good);
    publishedItem(['status' => ContentStatus::Rejected], $good);

    $response = $this->getJson(CONTENT_URI.'/sources')->assertOk()->assertJsonCount(1, 'data');

    expect($response->json('data.0'))->toBe([
        'slug' => 'good-blog',
        'name' => 'Good Blog',
        'homepage_url' => 'https://good.example.org/',
        'connector' => 'rss',
        'health' => 'healthy',
        'last_success_at' => '2026-12-01T11:50:00+00:00',
        'published_items' => 2,
    ]);

    expect($response->getContent())->not->toContain('secret.example.org')->and($response->getContent())->not->toContain('etag')->and($response->getContent())->not->toContain('source_error');
});

// ------------------------------------------------------------------ MCP

it('offers the content tools over MCP, read-only and open-world', function () {
    $tools = collect(mcp('tools/list')->assertOk()->json('result.tools'))->keyBy('name');

    foreach (['content_search', 'content_topics', 'content_sources'] as $name) {
        expect($tools)->toHaveKey($name)
            ->and($tools[$name]['annotations']['readOnlyHint'])->toBeTrue()
            ->and($tools[$name]['annotations']['destructiveHint'])->toBeFalse()
            ->and($tools[$name]['description'])->toContain('third-party data');
    }

    $search = $tools['content_search']['inputSchema'];

    expect($search['properties'])->toHaveKeys(['q', 'topic', 'kind', 'technology', 'source', 'since', 'sort', 'per_page', 'page'])
        ->and($search['properties']['topic']['items']['enum'])->toContain('artificial_intelligence', 'mcp_agents')
        ->and($search['additionalProperties'])->toBeFalse()
        ->and($search['required'])->toBe([]);
});

it('searches discovered content over MCP exactly like the REST endpoint, with short pages by default', function () {
    foreach (range(1, 12) as $n) {
        publishedItem(['title' => "Laravel news {$n}", 'topics' => ['backend'], 'published_at' => now()->subMinutes($n)]);
    }
    Event::fake([McpToolCalled::class]);

    $result = mcp('tools/call', ['name' => 'content_search', 'arguments' => ['topic' => ['backend']]])->assertOk()->assertJsonPath('result.isError', false)->json('result');
    $rest = $this->getJson(CONTENT_URI.'?topic[]=backend&per_page=10')->json('data');

    expect($result['structuredContent']['data'])->toEqual($rest)
        ->and($result['structuredContent']['meta'])->toBe(['page' => 1, 'per_page' => 10, 'total' => 12, 'last_page' => 2])
        ->and(json_decode($result['content'][0]['text'], true))->toEqual($result['structuredContent']);

    Event::assertDispatched(fn (McpToolCalled $event) => $event->tool === McpToolName::ContentSearch && $event->outcome === McpToolOutcome::Ok);
});

it('reports invalid content arguments as a tool error the model can act on', function () {
    $error = json_decode(mcp('tools/call', ['name' => 'content_search', 'arguments' => ['kind' => 'meme', 'since' => 'soon']])
        ->assertJsonPath('result.isError', true)
        ->json('result.content.0.text'), true);

    expect($error['code'])->toBe('invalid_input')->and(array_column($error['details'], 'path'))->toContain('/kind', '/since');
});

it('returns topics and sources over MCP', function () {
    $source = ContentSource::factory()->create(['slug' => 'good-blog']);
    publishedItem(['topics' => ['backend'], 'technologies' => ['laravel']], $source);

    $topics = mcp('tools/call', ['name' => 'content_topics', 'arguments' => []])->assertJsonPath('result.isError', false)->json('result.structuredContent');
    $sources = mcp('tools/call', ['name' => 'content_sources', 'arguments' => []])->assertJsonPath('result.isError', false)->json('result.structuredContent');

    expect($topics['topics'][0]['id'])->toBe('backend')
        ->and($topics['technologies'][0]['name'])->toBe('Laravel')
        ->and($sources['data'][0]['slug'])->toBe('good-blog')
        ->and($sources['data'][0]['published_items'])->toBe(1);
});

it('shares the content rate limit between REST and MCP', function () {
    config(['helpmedev.rate_limits.content' => 1, 'helpmedev.rate_limits.mcp' => 100]);

    $this->getJson(CONTENT_URI)->assertOk();

    $error = json_decode(mcp('tools/call', ['name' => 'content_search', 'arguments' => []])->assertJsonPath('result.isError', true)->json('result.content.0.text'), true);

    expect($error['code'])->toBe('rate_limited');
});

// ------------------------------------------------------------------ technologies (the knowledge graph)

it('connects a technology to what it builds on, what builds on it and what is mentioned with it', function () {
    publishedItem(['technologies' => ['laravel', 'php', 'redis'], 'published_at' => now()->subDays(2)]);
    publishedItem(['technologies' => ['laravel', 'redis'], 'published_at' => now()->subDays(5)]);
    publishedItem(['technologies' => ['laravel', 'docker'], 'published_at' => now()->subDays(40)]);
    publishedItem(['technologies' => ['laravel'], 'published_at' => now()->subDays(100)]);
    publishedItem(['technologies' => ['react', 'redis']]);
    publishedItem(['technologies' => ['laravel', 'mysql'], 'status' => ContentStatus::Quarantined]);

    $json = $this->getJson(CONTENT_URI.'/technologies/laravel')->assertOk()->assertHeader('Cache-Control', 'max-age=60, public')->json('data');

    expect($json['id'])->toBe('laravel')
        ->and($json['name'])->toBe('Laravel')
        ->and($json['topics'])->toBe([['id' => 'frameworks', 'label' => 'Frameworks'], ['id' => 'backend', 'label' => 'Backend']])
        ->and($json['builds_on'])->toBe([['id' => 'php', 'name' => 'PHP']])
        ->and($json['built_on_it'])->toBe([])
        // redis twice, php and docker once each; mysql is in a quarantined item and react never appeared with it.
        ->and($json['related'])->toBe([
            ['id' => 'redis', 'name' => 'Redis', 'shared' => 2],
            ['id' => 'php', 'name' => 'PHP', 'shared' => 1],
            ['id' => 'docker', 'name' => 'Docker', 'shared' => 1],
        ])
        ->and($json['items_30d'])->toBe(2);
});

it('follows the taxonomy in both directions and through several levels', function () {
    $json = fn (string $id) => $this->getJson(CONTENT_URI."/technologies/{$id}")->assertOk()->json('data');

    expect(array_column($json('php')['built_on_it'], 'id'))->toContain('laravel', 'symfony')
        ->and($json('php')['builds_on'])->toBe([])
        ->and(array_column($json('mcp')['builds_on'], 'id'))->toBe(['ai-agents', 'llm'])
        ->and($json('nextjs')['builds_on'][0]['id'])->toBe('react');
});

it('has an empty neighborhood for a technology nothing mentions yet', function () {
    $this->getJson(CONTENT_URI.'/technologies/rust')->assertOk()->assertJsonPath('data.related', [])->assertJsonPath('data.items_30d', 0);
});

it('answers 404 for a technology that does not exist, and refuses odd ids', function (string $id, int $status) {
    $this->getJson(CONTENT_URI."/technologies/{$id}")->assertStatus($status);
})->with([['cobol', 404], ['UPPER', 404], ['a..b', 404], ['a b', 404], ['%00', 404]]);

it('explores a technology over MCP the same way', function () {
    publishedItem(['technologies' => ['laravel', 'redis']]);

    $result = mcp('tools/call', ['name' => 'content_technology', 'arguments' => ['id' => 'laravel']])->assertJsonPath('result.isError', false)->json('result.structuredContent');
    $rest = $this->getJson(CONTENT_URI.'/technologies/laravel')->json('data');

    expect($result)->toEqual($rest);

    $error = json_decode(mcp('tools/call', ['name' => 'content_technology', 'arguments' => ['id' => 'cobol']])->assertJsonPath('result.isError', true)->json('result.content.0.text'), true);

    expect($error['code'])->toBe('invalid_input')->and(array_column($error['details'], 'path'))->toContain('/id');
    expect(collect(mcp('tools/list')->json('result.tools'))->firstWhere('name', 'content_technology')['inputSchema']['required'])->toBe(['id']);
});

it('lists every technology the taxonomy knows, whatever has been discovered', function () {
    $json = $this->getJson(CONTENT_URI.'/technologies')->assertOk()->assertHeader('Cache-Control', 'max-age=60, public')->json('data');
    $byId = collect($json)->keyBy('id');

    expect(count($json))->toBeGreaterThan(50)
        ->and($byId['laravel'])->toBe(['id' => 'laravel', 'name' => 'Laravel', 'topics' => ['frameworks', 'backend'], 'builds_on' => ['php']])
        ->and($byId['php']['topics'])->toContain('programming_languages')
        ->and($byId['php']['builds_on'])->toBe([]);

    // The list route is not shadowed by the one-technology route, and the reverse.
    $this->getJson(CONTENT_URI.'/technologies/laravel')->assertOk()->assertJsonPath('data.id', 'laravel');
});
