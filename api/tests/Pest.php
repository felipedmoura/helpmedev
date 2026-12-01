<?php

use App\Data\Content\DiscoveredItem;
use App\Data\Content\FetchBatch;
use App\Data\Content\NormalizedItem;
use App\Enums\Content\ConnectorType;
use App\Enums\Content\ContentKind;
use App\Http\Integrations\Netkit\NetkitClient;
use App\Models\ContentSource;
use App\Services\Content\Connectors\ConnectorRegistry;
use App\Services\Content\Connectors\SourceHttp;
use App\Services\Content\Pipeline\ContentNormalizer;
use Carbon\CarbonImmutable;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

pest()->extend(TestCase::class)->in('Feature', 'Unit');

/**
 * A well-formed netkit DNS lookup payload.
 *
 * @param list<array{type: string, status: string, records: list<array{value: string, priority?: int}>}>|null $results
 * @return array<string, mixed>
 */
function netkitLookupPayload(string $hostname = 'example.com', ?array $results = null): array
{
    return [
        'hostname' => $hostname,
        'resolver' => '1.1.1.1:53',
        'duration_ms' => 12,
        'results' => $results ?? [
            ['type' => 'A', 'status' => 'ok', 'records' => [['value' => '93.184.215.14']]],
            ['type' => 'MX', 'status' => 'ok', 'records' => [['value' => 'mail.example.com.', 'priority' => 10]]],
        ],
    ];
}

function fakeNetkit(mixed $lookup = null, int $status = 200): void
{
    Http::preventStrayRequests();
    Http::fake([
        'netkit.test/healthz' => Http::response(['status' => 'up']),
        'netkit.test/v1/dns/lookup' => Http::response($lookup ?? netkitLookupPayload(), $status),
    ]);
}

/**
 * A connector's raw item, with sensible defaults.
 *
 * @param array<string, mixed> $overrides
 */
function discoveredItem(array $overrides = []): DiscoveredItem
{
    return new DiscoveredItem(...[
        'kind' => ContentKind::Article,
        'externalId' => 'item-1',
        'title' => 'Laravel 13.44 adds queue improvements',
        'url' => 'https://blog.example.org/posts/laravel-13-44',
        'summary' => 'Workers retry failed jobs with backoff.',
        'publishedAt' => CarbonImmutable::now()->subHours(3),
        ...$overrides,
    ]);
}

/**
 * The same item after normalization.
 *
 * @param array<string, mixed> $overrides
 */
function normalizedItem(array $overrides = []): NormalizedItem
{
    $item = app(ContentNormalizer::class)->normalize(discoveredItem($overrides));

    expect($item)->not->toBeNull();

    return $item;
}

/**
 * @return array<string, mixed>
 */
function netkitFetchPayload(int $status = 200, string $body = '{"hits":[]}'): array
{
    return [
        'status' => $status,
        'final_url' => 'https://hn.algolia.com/api/v1/search',
        'content_type' => 'application/json',
        'etag' => '"abc"',
        'last_modified' => 'Tue, 01 Dec 2026 10:00:00 GMT',
        'rate_limit_remaining' => 9990,
        'body' => $body,
        'duration_ms' => 87,
    ];
}

function contentFixture(string $name): string
{
    return (string) file_get_contents(__DIR__.'/Fixtures/Content/'.$name);
}

/**
 * Runs a connector end to end (connector → SourceHttp → NetkitClient → faked netkit) against a recorded response.
 *
 * @param array<string, mixed> $config
 * @param array<string, mixed> $cursor
 * @param array<string, mixed> $netkit Fields of netkit's answer that replace the defaults (status, etag...).
 */
function runConnector(ConnectorType $type, array $config, string $body, array $cursor = [], array $netkit = []): FetchBatch
{
    // Http::fake() accumulates and the first matching stub wins, so each run starts from a clean factory.
    Http::swap(new Factory);
    Http::preventStrayRequests();
    Http::fake([
        'netkit.test/v1/fetch' => Http::response([...netkitFetchPayload(200, $body), ...$netkit]),
    ]);

    $source = ContentSource::factory()->make(['connector' => $type, 'config' => $config, 'cursor' => $cursor]);
    $connector = app(ConnectorRegistry::class)->get($type);

    return $connector->fetch($source, new SourceHttp(
        app(NetkitClient::class),
        $connector->allowedHosts($source),
        static fn (int $microseconds) => null,
    ));
}

/**
 * A minimal RSS 2.0 document.
 *
 * @param list<array{title: string, link: string, guid?: string, date?: string|null, description?: string, categories?: list<string>}> $items
 */
function rssXml(array $items): string
{
    $entries = array_map(static function (array $item): string {
        $guid = $item['guid'] ?? $item['link'];
        $date = array_key_exists('date', $item) ? $item['date'] : 'Mon, 30 Nov 2026 10:00:00 +0000';

        return '<item>'
            .'<title>'.htmlspecialchars($item['title'], ENT_XML1).'</title>'
            .'<link>'.htmlspecialchars($item['link'], ENT_XML1).'</link>'
            .'<guid>'.htmlspecialchars($guid, ENT_XML1).'</guid>'
            .($date === null ? '' : "<pubDate>{$date}</pubDate>")
            .'<description>'.htmlspecialchars($item['description'] ?? '', ENT_XML1).'</description>'
            .implode('', array_map(static fn (string $category): string => '<category>'.htmlspecialchars($category, ENT_XML1).'</category>', $item['categories'] ?? []))
            .'</item>';
    }, $items);

    return '<?xml version="1.0"?><rss version="2.0"><channel><title>Feed</title>'.implode('', $entries).'</channel></rss>';
}

/**
 * Makes netkit answer each fetched URL with its own body (a string, or a full netkit payload array), and fail
 * everything else the test did not plan for.
 *
 * @param array<string, string|array<string, mixed>> $answers URL (without query) → body or payload.
 */
function fakeSources(array $answers): void
{
    Http::swap(new Factory);
    Http::preventStrayRequests();
    Http::fake([
        'netkit.test/v1/fetch' => static function (Request $request) use ($answers) {
            $url = (string) strtok((string) $request['url'], '?');
            $answer = $answers[$url] ?? throw new RuntimeException("Unplanned fetch of {$url}");

            return is_array($answer)
                ? Http::response($answer[0] ?? $answer, $answer[1] ?? 200)
                : Http::response(netkitFetchPayload(200, $answer));
        },
    ]);
}

/**
 * An RSS source with sensible policy, persisted.
 *
 * @param array<string, mixed> $attributes
 */
function rssSource(string $feed = 'https://blog.example.org/feed.xml', array $attributes = []): ContentSource
{
    return ContentSource::factory()->create([
        'connector' => ConnectorType::Rss,
        'config' => ['feed_url' => $feed],
        'reliability' => 80,
        'interval_minutes' => 60,
        ...$attributes,
    ]);
}

const MCP_URI = '/api/v1/mcp';
const MCP_VERSION = '2026-07-28';

/**
 * Sends one 2026-07-28 request with the routing headers a conforming client adds.
 *
 * @param array<string, mixed> $params
 * @param array<string, string> $headers
 */
function mcp(string $method, array $params = [], int|string|null $id = 1, array $headers = []): TestResponse
{
    $params['_meta'] = ['io.modelcontextprotocol/protocolVersion' => MCP_VERSION, 'io.modelcontextprotocol/clientCapabilities' => []];
    $routing = ['MCP-Protocol-Version' => MCP_VERSION, 'Mcp-Method' => $method];

    if ($method === 'tools/call' && is_string($params['name'] ?? null)) {
        $routing['Mcp-Name'] = $params['name'];
    }

    return test()->postJson(MCP_URI, ['jsonrpc' => '2.0', 'id' => $id, 'method' => $method, 'params' => $params], [...$routing, ...$headers]);
}

/**
 * @param array<string, mixed> $body
 * @param array<string, string> $headers
 */
function mcpRaw(array $body, array $headers = []): TestResponse
{
    return test()->postJson(MCP_URI, $body, $headers);
}
