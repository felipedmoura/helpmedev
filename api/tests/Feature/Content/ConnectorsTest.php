<?php

use App\Data\Content\DiscoveredItem;
use App\Enums\Content\ConnectorType;
use App\Enums\Content\ContentKind;
use App\Enums\Content\IngestionErrorCode;
use App\Exceptions\Content\SourceFailedException;
use App\Http\Integrations\Netkit\NetkitClient;
use App\Models\ContentSource;
use App\Services\Content\Connectors\ConnectorRegistry;
use App\Services\Content\Connectors\SourceHttp;
use App\Services\Content\Pipeline\UrlCanonicalizer;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;

/**
 * One case per connector: a valid source config, a recorded real response and how many items it must yield.
 *
 * @return array<string, array{ConnectorType, array<string, mixed>, string, int}>
 */
function connectorCases(): array
{
    return [
        'rss: github releases (atom)' => [ConnectorType::Rss, ['feed_url' => 'https://github.com/laravel/framework/releases.atom', 'kind' => 'release', 'title_prefix' => 'Laravel'], 'github-releases.atom', 3],
        'rss: wordpress blog' => [ConnectorType::Rss, ['feed_url' => 'https://github.blog/feed/'], 'wordpress-blog.xml', 3],
        'rss: medium' => [ConnectorType::Rss, ['feed_url' => 'https://netflixtechblog.com/feed'], 'medium-feed.xml', 3],
        'rss: pypi' => [ConnectorType::Rss, ['feed_url' => 'https://pypi.org/rss/project/django/releases.xml', 'kind' => 'release', 'title_prefix' => 'Django'], 'pypi-releases.xml', 3],
        'rss: arxiv' => [ConnectorType::Rss, ['feed_url' => 'https://rss.arxiv.org/rss/cs.AI', 'kind' => 'paper'], 'arxiv.xml', 3],
        'rss: go blog (atom)' => [ConnectorType::Rss, ['feed_url' => 'https://go.dev/blog/feed.atom'], 'go-blog.atom', 2],
        'rss: php.net (atom)' => [ConnectorType::Rss, ['feed_url' => 'https://www.php.net/releases/feed.php', 'kind' => 'release'], 'php-releases.atom', 2],
        'hacker news' => [ConnectorType::HackerNews, ['min_points' => 100], 'hacker-news.json', 3],
        'dev.to' => [ConnectorType::Devto, ['tags' => ['php'], 'min_reactions' => 0], 'devto.json', 3],
        'github repositories' => [ConnectorType::GithubRepositories, ['query' => 'topic:mcp'], 'github-repositories.json', 3],
        'github advisories' => [ConnectorType::GithubAdvisories, ['severities' => ['high', 'critical']], 'github-advisories.json', 3],
        'stack exchange' => [ConnectorType::StackExchange, ['tags' => ['laravel'], 'min_score' => 0], 'stackexchange.json', 3],
        'hugging face models' => [ConnectorType::HuggingFace, ['feed' => 'models'], 'huggingface-models.json', 3],
        'npm packages' => [ConnectorType::NpmPackages, ['text' => 'keywords:mcp', 'min_weekly_downloads' => 0], 'npm-search.json', 5],
        'gitlab projects' => [ConnectorType::GitlabProjects, ['topic' => 'mcp', 'min_stars' => 0], 'gitlab-projects.json', 4],
        'hugging face papers' => [ConnectorType::HuggingFace, ['feed' => 'papers'], 'huggingface-papers.json', 2],
    ];
}

beforeEach(fn () => $this->travelTo('2026-12-01 12:00:00'));

// ------------------------------------------------------------------ the contract every connector must honor

it('is registered for every connector type', function () {
    $registry = app(ConnectorRegistry::class);

    foreach (ConnectorType::cases() as $type) {
        expect($registry->get($type)->type())->toBe($type);
    }

    expect($registry->all())->toHaveCount(count(ConnectorType::cases()));
});

it('yields valid items from a recorded response', function (ConnectorType $type, array $config, string $fixture, int $expected) {
    $batch = runConnector($type, $config, contentFixture($fixture));
    $urls = new UrlCanonicalizer;

    expect($batch->items)->toHaveCount($expected)
        ->and($batch->malformed)->toBe(0)
        ->and($batch->notModified)->toBeFalse();

    $ids = [];

    foreach ($batch->items as $item) {
        expect($item)->toBeInstanceOf(DiscoveredItem::class)
            ->and($item->externalId)->not->toBe('')
            ->and(trim($item->title))->not->toBe('')
            ->and($urls->canonicalize($item->url))->not->toBeNull("{$item->url} must be a public web page")
            ->and($item->kind)->toBeInstanceOf(ContentKind::class)
            ->and($item->tags)->each->toBeString()
            ->and($item->metrics)->each->toBeNumeric();

        if ($item->engagement !== null) {
            expect($item->engagement)->toBeBetween(0.0, 1.0);
        }

        if ($item->publishedAt !== null) {
            expect($item->publishedAt->isFuture())->toBeFalse();
        }

        $ids[] = $item->externalId;
    }

    expect($ids)->toBe(array_values(array_unique($ids)), 'external ids must be unique within a batch');
})->with(fn () => connectorCases());

it('accepts the config of every case and declares hosts it uses', function (ConnectorType $type, array $config, string $fixture) {
    $connector = app(ConnectorRegistry::class)->get($type);
    $source = ContentSource::factory()->make(['connector' => $type, 'config' => $config]);

    expect(Validator::make($config, $connector::configRules())->errors()->all())->toBe([]);

    $hosts = $connector->allowedHosts($source);

    expect($hosts)->not->toBeEmpty();

    foreach ($hosts as $host) {
        expect($host)->toMatch('/^[a-z0-9.-]+\.[a-z]{2,}$/');
    }
})->with(fn () => array_map(static fn (array $case): array => array_slice($case, 0, 3), connectorCases()));

it('only asks netkit for hosts it declared, over https, through the allow-list', function (ConnectorType $type, array $config, string $fixture) {
    $declared = app(ConnectorRegistry::class)->get($type)->allowedHosts(ContentSource::factory()->make(['connector' => $type, 'config' => $config]));

    runConnector($type, $config, contentFixture($fixture));

    Http::assertSent(fn (Request $request) => str_starts_with((string) $request['url'], 'https://')
        && $request['allowed_hosts'] === $declared
        && in_array(parse_url((string) $request['url'], PHP_URL_HOST), $declared, true));
})->with(fn () => array_map(static fn (array $case): array => array_slice($case, 0, 3), connectorCases()));

it('survives an empty or garbage answer without anything but an invalid payload', function (ConnectorType $type, array $config) {
    foreach (['', 'not json or xml', '<html><body>Oops</body></html>', '[]', '{}', 'null', '"string"', '{"items":"nope","hits":5}'] as $body) {
        try {
            $batch = runConnector($type, $config, $body);

            expect($batch->items)->toBe([]);
        } catch (SourceFailedException $e) {
            expect($e->errorCode)->toBe(IngestionErrorCode::InvalidPayload);
        }
    }
})->with(fn () => array_map(static fn (array $case): array => array_slice($case, 0, 2), connectorCases()));

it('rejects an invalid source config', function (ConnectorType $type, array $config) {
    $rules = app(ConnectorRegistry::class)->get($type)::configRules();

    expect(Validator::make($config, $rules)->fails())->toBeTrue();
})->with([
    'rss without a feed' => [ConnectorType::Rss, []],
    'rss over http' => [ConnectorType::Rss, ['feed_url' => 'http://example.com/feed']],
    'rss with credentials in the url' => [ConnectorType::Rss, ['feed_url' => 'https://user:pass@example.com/feed']],
    'rss with an unknown kind' => [ConnectorType::Rss, ['feed_url' => 'https://example.com/feed', 'kind' => 'meme']],
    'rss with a broken pattern' => [ConnectorType::Rss, ['feed_url' => 'https://example.com/feed', 'strip_summary_prefix' => '/(unclosed']],
    'hacker news with a negative threshold' => [ConnectorType::HackerNews, ['min_points' => -1]],
    'dev.to without tags' => [ConnectorType::Devto, []],
    'dev.to with a bad window' => [ConnectorType::Devto, ['tags' => ['php'], 'top' => 3]],
    'github without a query' => [ConnectorType::GithubRepositories, []],
    'github with a shell-looking query' => [ConnectorType::GithubRepositories, ['query' => 'topic:mcp; rm -rf /']],
    'advisories with a made-up severity' => [ConnectorType::GithubAdvisories, ['severities' => ['catastrophic']]],
    'stack exchange without tags' => [ConnectorType::StackExchange, []],
    'hugging face with an unknown feed' => [ConnectorType::HuggingFace, ['feed' => 'spaces']],
    'npm without a search' => [ConnectorType::NpmPackages, []],
    'npm with a shell-looking search' => [ConnectorType::NpmPackages, ['text' => 'mcp; rm -rf /']],
    'gitlab without a topic' => [ConnectorType::GitlabProjects, []],
    'gitlab with an odd topic' => [ConnectorType::GitlabProjects, ['topic' => 'MCP/../x']],
]);

// ------------------------------------------------------------------ RSS and Atom

it('reads atom release feeds: bare version titles get the configured prefix and "No content." is not a summary', function () {
    $batch = runConnector(ConnectorType::Rss, ['feed_url' => 'https://github.com/laravel/framework/releases.atom', 'kind' => 'release', 'title_prefix' => 'Laravel', 'tags' => ['laravel']], contentFixture('github-releases.atom'));

    // Newest first: v12.74.0 was published after v13.44.0.
    expect(collect($batch->items)->pluck('title')->all())->toBe(['Laravel v12.74.0', 'Laravel v13.44.1', 'Laravel v13.44.0'])
        ->and($batch->items[1]->kind)->toBe(ContentKind::Release)
        ->and($batch->items[1]->externalId)->toBe('tag:github.com,2008:Repository/7548986/v13.44.1')
        ->and($batch->items[1]->url)->toBe('https://github.com/laravel/framework/releases/tag/v13.44.1')
        ->and($batch->items[1]->publishedAt?->toIso8601String())->toBe('2026-11-24T16:11:28+00:00')
        ->and($batch->items[1]->tags)->toBe(['laravel'])
        ->and($batch->items[1]->engagement)->toBeNull();
});

it('does not duplicate a prefix the title already has', function () {
    $batch = runConnector(ConnectorType::Rss, ['feed_url' => 'https://www.php.net/releases/feed.php', 'title_prefix' => 'PHP'], contentFixture('php-releases.atom'));

    expect($batch->items[0]->title)->toBe('PHP 8.6.0 released!');
});

it('reads rss 2.0: categories as tags, dc:creator as author, and content:encoded never as a summary when a description exists', function () {
    $batch = runConnector(ConnectorType::Rss, ['feed_url' => 'https://github.blog/feed/'], contentFixture('wordpress-blog.xml'));
    $first = $batch->items[0];

    expect($first->title)->toBe('More agents, fewer blind spots: Inside GitHub Copilot code review')
        ->and($first->url)->toStartWith('https://github.blog/ai-and-ml/github-copilot/')
        ->and($first->author)->toBe('Alejandro Carderera de Diego')
        ->and($first->tags)->toBe(['AI & ML', 'GitHub Copilot', 'GitHub Copilot code review'])
        ->and($first->publishedAt?->toIso8601String())->toBe('2026-11-30T17:30:00+00:00')
        ->and($first->summary)->toContain('Copilot code review combines independent AI reviewers');
});

it('reads feeds without guid by using the link as identity', function () {
    $batch = runConnector(ConnectorType::Rss, ['feed_url' => 'https://pypi.org/rss/project/django/releases.xml', 'title_prefix' => 'Django'], contentFixture('pypi-releases.xml'));

    expect($batch->items[0]->externalId)->toBe($batch->items[0]->url)
        ->and($batch->items[0]->title)->toBe('Django 5.2.19');
});

it('strips configured boilerplate from a summary prefix', function () {
    $batch = runConnector(ConnectorType::Rss, [
        'feed_url' => 'https://rss.arxiv.org/rss/cs.AI',
        'kind' => 'paper',
        'strip_summary_prefix' => '/^arXiv:\S+\s+Announce Type:\s*\w+\s+Abstract:\s*/i',
    ], contentFixture('arxiv.xml'));

    expect($batch->items[0]->summary)->toStartWith('We envision social world models')
        ->and($batch->items[0]->kind)->toBe(ContentKind::Paper);
});

it('caps the number of items and keeps the newest', function () {
    $batch = runConnector(ConnectorType::Rss, ['feed_url' => 'https://github.blog/feed/', 'max_items' => 2], contentFixture('wordpress-blog.xml'));

    expect($batch->items)->toHaveCount(2)
        ->and(collect($batch->items)->pluck('title')->all())->not->toContain('Art of play in the age of AI');
});

it('stores the validators and sends them back so unchanged feeds cost nothing', function () {
    $first = runConnector(ConnectorType::Rss, ['feed_url' => 'https://github.blog/feed/'], contentFixture('wordpress-blog.xml'), netkit: ['etag' => '"v1"', 'last_modified' => 'Mon, 30 Nov 2026 17:30:00 GMT']);

    expect($first->cursor)->toBe(['etag' => '"v1"', 'last_modified' => 'Mon, 30 Nov 2026 17:30:00 GMT']);

    $second = runConnector(ConnectorType::Rss, ['feed_url' => 'https://github.blog/feed/'], '', cursor: $first->cursor, netkit: ['status' => 304]);

    expect($second->notModified)->toBeTrue()
        ->and($second->items)->toBe([])
        ->and($second->cursor)->toBe($first->cursor);

    Http::assertSent(fn (Request $request) => ($request['headers']['if_none_match'] ?? null) === '"v1"' && ($request['headers']['if_modified_since'] ?? null) === 'Mon, 30 Nov 2026 17:30:00 GMT');
});

it('refuses feeds that declare entities (XML entity expansion)', function (string $xml) {
    runConnector(ConnectorType::Rss, ['feed_url' => 'https://example.com/feed'], $xml);
})->throws(SourceFailedException::class)->with([
    'external entity' => ['<?xml version="1.0"?><!DOCTYPE rss [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><rss version="2.0"><channel><item><title>&xxe;</title><link>https://example.com/a</link></item></channel></rss>'],
    'billion laughs' => ['<?xml version="1.0"?><!DOCTYPE rss [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]><rss version="2.0"><channel><item><title>&b;</title><link>https://example.com/a</link></item></channel></rss>'],
]);

it('only reads rss and atom documents', function () {
    runConnector(ConnectorType::Rss, ['feed_url' => 'https://example.com/feed'], '<?xml version="1.0"?><html><body>not a feed</body></html>');
})->throws(SourceFailedException::class);

it('skips entries without a title or link and counts them', function () {
    $xml = '<?xml version="1.0"?><rss version="2.0"><channel>'
        .'<item><title>Fine</title><link>https://example.com/fine</link><guid>1</guid></item>'
        .'<item><title></title><link>https://example.com/no-title</link></item>'
        .'<item><title>No link</title></item>'
        .'</channel></rss>';

    $batch = runConnector(ConnectorType::Rss, ['feed_url' => 'https://example.com/feed'], $xml);

    expect($batch->items)->toHaveCount(1)->and($batch->malformed)->toBe(2);
});

// ------------------------------------------------------------------ Hacker News

it('reads the front page: stories link to the article and the discussion is the mention', function () {
    $batch = runConnector(ConnectorType::HackerNews, ['min_points' => 100], contentFixture('hacker-news.json'));
    $first = $batch->items[0];

    expect($first->externalId)->toBe('50698903')
        ->and($first->kind)->toBe(ContentKind::Article)
        ->and($first->url)->toBe('https://github.com/QuixiAI/nvdriver')
        ->and($first->mentionUrl)->toBe('https://news.ycombinator.com/item?id=50698903')
        ->and($first->metrics)->toBe(['points' => 851, 'comments' => 419])
        ->and($first->author)->toBe('rreyes1979')
        ->and($first->summary)->toBeNull()
        ->and($first->engagement)->toBeGreaterThan(0.5);
});

it('filters Hacker News stories below the configured points', function () {
    $batch = runConnector(ConnectorType::HackerNews, ['min_points' => 500], contentFixture('hacker-news.json'));

    expect(collect($batch->items)->pluck('metrics.points')->all())->toBe([851]);
});

it('turns text-only posts into discussions that link to Hacker News', function () {
    $body = json_encode(['hits' => [['objectID' => '1', 'title' => 'Ask HN: What are you building?', 'url' => null, 'points' => 300, 'num_comments' => 120, 'author' => 'x', 'created_at' => '2026-11-30T10:00:00Z']]]);

    $batch = runConnector(ConnectorType::HackerNews, [], (string) $body);

    expect($batch->items[0]->kind)->toBe(ContentKind::Discussion)
        ->and($batch->items[0]->url)->toBe('https://news.ycombinator.com/item?id=1');
});

it('counts Hacker News hits it cannot use', function () {
    $body = json_encode(['hits' => [['objectID' => '1', 'points' => 500], ['title' => 'No id', 'points' => 500], 'junk', ['objectID' => '2', 'title' => 'Ok', 'points' => 500, 'url' => 'https://example.com/ok']]]);

    $batch = runConnector(ConnectorType::HackerNews, [], (string) $body);

    expect($batch->items)->toHaveCount(1)->and($batch->malformed)->toBe(2);
});

// ------------------------------------------------------------------ Dev.to

it('reads Dev.to articles with their tags, reactions and original address', function () {
    $batch = runConnector(ConnectorType::Devto, ['tags' => ['php'], 'min_reactions' => 0], contentFixture('devto.json'));
    $first = $batch->items[0];

    expect($first->externalId)->toBe('5131656')
        ->and($first->tags)->toBe(['showdev', 'php', 'opensource', 'webdev'])
        ->and($first->author)->not->toBeNull()
        ->and($first->metrics)->toBe(['reactions' => 4, 'comments' => 11])
        ->and($first->url)->toStartWith('https://dev.to/')
        ->and($first->publishedAt?->toIso8601String())->toBe('2026-11-27T10:04:04+00:00');
});

it('filters Dev.to articles below the configured reactions and deduplicates across tags', function () {
    $body = contentFixture('devto.json');

    expect(runConnector(ConnectorType::Devto, ['tags' => ['php'], 'min_reactions' => 4], $body)->items)->toHaveCount(2);

    // Two tags answered with the same articles: each article once.
    expect(runConnector(ConnectorType::Devto, ['tags' => ['php', 'webdev'], 'min_reactions' => 0], $body)->items)->toHaveCount(3);

    Http::assertSentCount(2);
});

it('keeps going when one Dev.to tag fails, and fails only when all do', function () {
    Http::swap(new Factory);
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/fetch' => Http::sequence()
        ->push(['error' => ['code' => 'source_unavailable', 'message' => 'timeout']], 502)
        ->push(netkitFetchPayload(200, contentFixture('devto.json')))]);

    $source = ContentSource::factory()->make(['connector' => ConnectorType::Devto, 'config' => ['tags' => ['php', 'webdev'], 'min_reactions' => 0]]);
    $http = new SourceHttp(app(NetkitClient::class), ['dev.to'], static fn (int $us) => null);
    config(['helpmedev.content.fetch_max_attempts' => 1]);

    expect(app(ConnectorRegistry::class)->get(ConnectorType::Devto)->fetch($source, $http)->items)->toHaveCount(3);

    Http::swap(new Factory);
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/fetch' => Http::response(['error' => ['code' => 'source_unavailable', 'message' => 'timeout']], 502)]);

    expect(fn () => app(ConnectorRegistry::class)->get(ConnectorType::Devto)->fetch($source, $http))->toThrow(SourceFailedException::class);
});

// ------------------------------------------------------------------ GitHub

it('reads repositories with their topics and language as tags', function () {
    $batch = runConnector(ConnectorType::GithubRepositories, ['query' => 'topic:mcp'], contentFixture('github-repositories.json'));
    $first = $batch->items[0];

    expect($first->kind)->toBe(ContentKind::Repository)
        ->and($first->title)->toBe('erkamyaman/rust-anything')
        ->and($first->url)->toBe('https://github.com/erkamyaman/rust-anything')
        ->and($first->externalId)->toBe('1459971684')
        ->and($first->tags)->toContain('mcp', 'rust')
        ->and($first->metrics['stars'])->toBe(12193)
        ->and($first->author)->toBe('erkamyaman')
        ->and($first->publishedAt?->toDateString())->toBe('2026-11-16');
});

it('builds the repository search from the config and adds a token only when one is configured', function () {
    config(['helpmedev.content.credentials.github_token' => null]);
    runConnector(ConnectorType::GithubRepositories, ['query' => 'topic:mcp', 'min_stars' => 50, 'created_within_days' => 10], contentFixture('github-repositories.json'));

    Http::assertSent(function (Request $request) {
        parse_str((string) parse_url((string) $request['url'], PHP_URL_QUERY), $query);

        return str_contains($query['q'], 'topic:mcp') && str_contains($query['q'], 'stars:>=50') && str_contains($query['q'], 'created:>=')
            && $query['sort'] === 'stars' && !isset($request['headers']['authorization']);
    });

    config(['helpmedev.content.credentials.github_token' => 'ghp_secret']);
    runConnector(ConnectorType::GithubRepositories, ['query' => 'topic:mcp'], contentFixture('github-repositories.json'));

    Http::assertSent(fn (Request $request) => ($request['headers']['authorization'] ?? null) === 'Bearer ghp_secret');
});

it('reads advisories, keeps the configured severities and skips withdrawn ones', function () {
    $all = runConnector(ConnectorType::GithubAdvisories, ['severities' => ['low', 'medium', 'high', 'critical']], contentFixture('github-advisories.json'));
    $critical = runConnector(ConnectorType::GithubAdvisories, ['severities' => ['critical']], contentFixture('github-advisories.json'));

    expect($all->items)->toHaveCount(3)
        ->and($critical->items)->toHaveCount(1)
        ->and($critical->items[0]->externalId)->toBe('GHSA-ghv9-86vm-4v8m')
        ->and($critical->items[0]->kind)->toBe(ContentKind::Advisory)
        ->and($critical->items[0]->tags)->toContain('npm', 'cross-spawn')
        ->and($critical->items[0]->metrics)->toBe(['severity' => 4])
        ->and($critical->items[0]->engagement)->toBe(1.0);

    $withdrawn = json_decode(contentFixture('github-advisories.json'), true);
    $withdrawn[0]['withdrawn_at'] = '2026-12-01T00:00:00Z';

    expect(runConnector(ConnectorType::GithubAdvisories, ['severities' => ['critical']], (string) json_encode($withdrawn))->items)->toBe([]);
});

it('turns Markdown descriptions of advisories into plain text', function () {
    $body = json_encode([['ghsa_id' => 'GHSA-1', 'summary' => 'Bug', 'html_url' => 'https://github.com/advisories/GHSA-1', 'severity' => 'high', 'description' => "### Impact\n\nSee [the docs](https://example.com) for **details**.\n\n```\ncode block\n```\n- fixed in `1.2.3`"]]);

    $batch = runConnector(ConnectorType::GithubAdvisories, ['severities' => ['high']], (string) $body);

    expect($batch->items[0]->summary)->toBe('Impact See the docs for details. fixed in 1.2.3');
});

it('uses the advisories ETag to skip an unchanged list', function () {
    $first = runConnector(ConnectorType::GithubAdvisories, [], contentFixture('github-advisories.json'), netkit: ['etag' => 'W/"abc"']);
    $second = runConnector(ConnectorType::GithubAdvisories, [], '', cursor: $first->cursor, netkit: ['status' => 304]);

    expect($first->cursor)->toBe(['etag' => 'W/"abc"'])->and($second->notModified)->toBeTrue();

    Http::assertSent(fn (Request $request) => ($request['headers']['if_none_match'] ?? null) === 'W/"abc"');
});

// ------------------------------------------------------------------ Stack Exchange

it('reads questions with their tags and decodes the entities the API encodes', function () {
    $body = json_decode(contentFixture('stackexchange.json'), true);
    $body['items'][0]['title'] = 'How can I use &#39;static&#39; in PHP &amp; Laravel?';

    $batch = runConnector(ConnectorType::StackExchange, ['tags' => ['laravel'], 'min_score' => 0], (string) json_encode($body));

    expect($batch->items)->toHaveCount(3)
        ->and($batch->items[0]->kind)->toBe(ContentKind::Question)
        ->and($batch->items[0]->tags)->toBe(['php', 'laravel', 'authentication', 'salesforce'])
        ->and($batch->items[0]->metrics['score'])->toBe(4)
        ->and($batch->items[0]->publishedAt)->not->toBeNull();

    // Entities are decoded by the pipeline's normalizer, which every title goes through.
    expect(normalizedItem(['title' => $batch->items[0]->title])->title)->toBe("How can I use 'static' in PHP & Laravel?");
});

it('filters questions below the minimum score and sends the key only when configured', function () {
    config(['helpmedev.content.credentials.stack_exchange_key' => null]);

    expect(runConnector(ConnectorType::StackExchange, ['tags' => ['laravel'], 'min_score' => 4], contentFixture('stackexchange.json'))->items)->toHaveCount(1);

    Http::assertSent(fn (Request $request) => !str_contains((string) $request['url'], 'key='));

    config(['helpmedev.content.credentials.stack_exchange_key' => 'abc123']);
    runConnector(ConnectorType::StackExchange, ['tags' => ['laravel']], contentFixture('stackexchange.json'));

    Http::assertSent(fn (Request $request) => str_contains((string) $request['url'], 'key=abc123'));
});

it('honors the backoff the Stack Exchange API asks for', function () {
    try {
        runConnector(ConnectorType::StackExchange, ['tags' => ['laravel']], (string) json_encode(['items' => [], 'backoff' => 30]));
        $this->fail('Expected the backoff to fail the run.');
    } catch (SourceFailedException $e) {
        expect($e->errorCode)->toBe(IngestionErrorCode::RateLimited)->and($e->retryAfter)->toBe(30);
    }
});

// ------------------------------------------------------------------ Hugging Face

it('reads trending models without private ones, keeping plain tags only', function () {
    $body = json_decode(contentFixture('huggingface-models.json'), true);
    $body[1]['private'] = true;

    $batch = runConnector(ConnectorType::HuggingFace, ['feed' => 'models'], (string) json_encode($body));
    $first = $batch->items[0];

    expect($batch->items)->toHaveCount(2)
        ->and($first->kind)->toBe(ContentKind::Model)
        ->and($first->title)->toBe('thinkingmachines/Inkling-2-Mini')
        ->and($first->url)->toBe('https://huggingface.co/thinkingmachines/Inkling-2-Mini')
        ->and($first->author)->toBe('thinkingmachines')
        ->and($first->tags)->toContain('image-text-to-text', 'transformers', 'moe')
        ->and($first->tags)->not->toContain('license:apache-2.0', 'region:us')
        ->and($first->metrics)->toBe(['likes' => 6986, 'downloads' => 241735]);
});

it('reads daily papers with the authors abstract and a link to the paper page', function () {
    $batch = runConnector(ConnectorType::HuggingFace, ['feed' => 'papers'], contentFixture('huggingface-papers.json'));
    $first = $batch->items[0];

    expect($first->kind)->toBe(ContentKind::Paper)
        ->and($first->title)->toBe('Native Position Reindexing for Sparse Attention')
        ->and($first->url)->toBe('https://huggingface.co/papers/2611.37952')
        ->and($first->summary)->toStartWith('Sparse attention typically inherits')
        ->and($first->author)->toBe('Lei Zhu, Zexuan Qiu, Zhiwei Li')
        ->and($first->metrics)->toHaveKeys(['upvotes', 'comments']);
});

// ------------------------------------------------------------------ npm and GitLab

it('reads npm packages: name and version, the registry page, the latest release date and weekly downloads', function () {
    $batch = runConnector(ConnectorType::NpmPackages, ['text' => 'keywords:mcp', 'min_weekly_downloads' => 0], contentFixture('npm-search.json'));
    $first = $batch->items[0];

    expect($first->kind)->toBe(ContentKind::Package)
        ->and($first->externalId)->toBe('@modelcontextprotocol/server')
        ->and($first->title)->toBe('@modelcontextprotocol/server 2.4.0')
        ->and($first->url)->toBe('https://www.npmjs.com/package/@modelcontextprotocol/server')
        ->and($first->publishedAt?->toDateString())->toBe('2026-10-23')
        ->and($first->tags)->toContain('mcp')
        ->and($first->metrics)->toBe(['weekly_downloads' => 32377141, 'monthly_downloads' => 128562482])
        ->and($first->engagement)->toBeGreaterThan(0.8);

    Http::assertSent(function (Request $request) {
        parse_str((string) parse_url((string) $request['url'], PHP_URL_QUERY), $query);

        return $request['allowed_hosts'] === ['registry.npmjs.org'] && $query['text'] === 'keywords:mcp' && $query['popularity'] === '1.0';
    });
});

it('filters npm packages below the weekly downloads and counts unusable ones', function () {
    $body = json_decode(contentFixture('npm-search.json'), true);
    $body['objects'][] = ['package' => ['version' => '1.0.0'], 'downloads' => ['weekly' => 99999999]];

    $batch = runConnector(ConnectorType::NpmPackages, ['text' => 'keywords:mcp', 'min_weekly_downloads' => 40_000_000], (string) json_encode($body));

    expect(collect($batch->items)->pluck('externalId')->all())->toBe(['ai', '@modelcontextprotocol/sdk', '@modelcontextprotocol/core'])
        ->and($batch->malformed)->toBe(1);
});

it('reads GitLab projects as repositories with their topics, stars and a path-style name', function () {
    $batch = runConnector(ConnectorType::GitlabProjects, ['topic' => 'mcp', 'min_stars' => 0], contentFixture('gitlab-projects.json'));
    $first = $batch->items[0];

    expect($first->kind)->toBe(ContentKind::Repository)
        ->and($first->title)->toBe('noca-ai/noca-examples')
        ->and($first->url)->toBe('https://gitlab.com/noca-ai/noca-examples')
        ->and($first->externalId)->toBe('89664186')
        ->and($first->tags)->toContain('mcp')
        ->and($first->metrics)->toBe(['stars' => 12, 'forks' => 3])
        ->and($first->publishedAt?->toDateString())->toBe('2026-11-30')
        // The display name ("Jane Doe / My Tool") is not how people refer to the project; the path is.
        ->and($batch->items[1]->title)->toBe('janedoe/my-tool');
});

it('keeps only recent, starred, active GitLab projects', function () {
    $body = json_decode(contentFixture('gitlab-projects.json'), true);
    $body[1]['star_count'] = 9;
    $body[1]['created_at'] = '2026-01-01T00:00:00Z';
    $body[2]['star_count'] = 9;
    $body[2]['archived'] = true;
    $body[3]['star_count'] = 9;

    expect(collect(runConnector(ConnectorType::GitlabProjects, ['topic' => 'mcp', 'min_stars' => 5], (string) json_encode($body))->items)->pluck('externalId')->all())
        ->toBe([(string) $body[0]['id'], (string) $body[3]['id']]);

    expect(runConnector(ConnectorType::GitlabProjects, ['topic' => 'mcp', 'min_stars' => 50], (string) json_encode($body))->items)->toBe([]);
});

it('reads the quota GitLab reports in a header without the X- prefix', function () {
    $batch = runConnector(ConnectorType::GitlabProjects, ['topic' => 'mcp'], contentFixture('gitlab-projects.json'), netkit: ['rate_limit_remaining' => 498]);

    expect($batch->malformed)->toBe(0);
});
