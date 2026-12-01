<?php

use App\Jobs\Health\ProbeDependenciesJob;
use App\Services\Content\IngestionService;
use App\Telemetry\Tracing;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Context;
use Illuminate\Support\Facades\Http;
use OpenTelemetry\API\Trace\SpanKind;
use OpenTelemetry\API\Trace\TracerProviderInterface;
use OpenTelemetry\SDK\Trace\ImmutableSpan;
use OpenTelemetry\SDK\Trace\SpanExporter\InMemoryExporter;
use OpenTelemetry\SDK\Trace\SpanProcessor\SimpleSpanProcessor;
use OpenTelemetry\SDK\Trace\TracerProvider;

uses(RefreshDatabase::class);

/**
 * Replaces the configured provider with one that records spans in memory.
 */
function recordSpans(): InMemoryExporter
{
    $exporter = new InMemoryExporter;
    $provider = new TracerProvider(new SimpleSpanProcessor($exporter));

    app()->instance(TracerProviderInterface::class, $provider);
    app()->instance(Tracing::class, new Tracing($provider->getTracer('test')));

    return $exporter;
}

/**
 * @return list<ImmutableSpan>
 */
function spans(InMemoryExporter $exporter): array
{
    /** @var list<ImmutableSpan> $spans */
    $spans = array_values(iterator_to_array($exporter->getSpans()));

    return $spans;
}

function spanNamed(InMemoryExporter $exporter, string $name): ImmutableSpan
{
    $span = collect(spans($exporter))->first(fn (ImmutableSpan $span) => $span->getName() === $name);

    expect($span)->not->toBeNull("Span [{$name}] was not recorded.");

    return $span;
}

it('records a server span per request without user data', function () {
    $exporter = recordSpans();

    $response = $this->getJson('/api/v1/resources/facets?section=discover&secret=value');

    $span = spanNamed($exporter, 'GET /api/v1/resources/facets');
    $attributes = $span->getAttributes()->toArray();

    expect($span->getKind())->toBe(SpanKind::KIND_SERVER)
        ->and($attributes)->toMatchArray([
            'http.request.method' => 'GET',
            'http.route' => '/api/v1/resources/facets',
            'http.response.status_code' => $response->status(),
            'helpmedev.request_id' => $response->headers->get('X-Request-Id'),
        ])
        ->and(array_keys($attributes))->not->toContain('url.query', 'url.full', 'client.address', 'user_agent.original');
})->skip(fn () => !extension_loaded('pdo_pgsql'), 'Needs the database.');

it('continues an incoming W3C trace', function () {
    $exporter = recordSpans();
    $traceId = '4bf92f3577b34da6a3ce929d0e0e4736';

    $this->getJson('/api/v1', ['traceparent' => "00-{$traceId}-00f067aa0ba902b7-01"]);

    $span = spanNamed($exporter, 'GET /api/v1');

    expect($span->getTraceId())->toBe($traceId)
        ->and($span->getParentSpanId())->toBe('00f067aa0ba902b7');
});

it('propagates the trace to netkit through a client span', function () {
    $exporter = recordSpans();
    fakeNetkit();

    $this->postJson('/api/v1/tools/dns/lookup', ['hostname' => 'example.com', 'types' => ['A']])->assertOk();

    $server = spanNamed($exporter, 'POST /api/v1/tools/dns/lookup');
    $client = spanNamed($exporter, 'netkit dns.lookup');

    expect($client->getKind())->toBe(SpanKind::KIND_CLIENT)
        ->and($client->getParentSpanId())->toBe($server->getSpanId())
        ->and($client->getAttributes()->get('http.response.status_code'))->toBe(200)
        ->and(json_encode($client->getAttributes()->toArray()))->not->toContain('example.com');

    $sent = null;
    Http::assertSent(function (Request $request) use (&$sent): bool {
        $sent = $request->header('traceparent')[0] ?? null;

        return true;
    });

    // Flags: sampled (01), optionally with the W3C level 2 "random trace id" bit (02).
    expect($sent)->toMatch("/^00-{$server->getTraceId()}-{$client->getSpanId()}-0[13]\$/");
});

it('marks failed netkit calls as errors', function () {
    $exporter = recordSpans();
    Http::fake(['netkit.test/*' => Http::failedConnection()]);

    $this->postJson('/api/v1/tools/dns/lookup', ['hostname' => 'example.com', 'types' => ['A']])->assertServiceUnavailable();

    expect(spanNamed($exporter, 'netkit dns.lookup')->getStatus()->getCode())->toBe('Error')
        ->and(spanNamed($exporter, 'POST /api/v1/tools/dns/lookup')->getAttributes()->get('http.response.status_code'))->toBe(503);
});

it('adds the trace id to the log context', function () {
    $exporter = recordSpans();
    $traceId = null;

    Route::get('/api/v1/_probe-context', function () use (&$traceId) {
        $traceId = Context::get('trace_id');

        return response()->noContent();
    });

    $this->get('/api/v1/_probe-context');

    expect($traceId)->toBe(spanNamed($exporter, 'GET /api/v1/_probe-context')->getTraceId());
});

it('traces the dependency probe job end to end', function () {
    $exporter = recordSpans();
    fakeNetkit();

    ProbeDependenciesJob::dispatchSync();

    $root = spanNamed($exporter, 'health.probe');

    expect($root->getParentSpanId())->toBe('0000000000000000')
        ->and(spanNamed($exporter, 'netkit health')->getParentSpanId())->toBe($root->getSpanId());
});

it('is a no-op when disabled', function () {
    fakeNetkit();

    $this->postJson('/api/v1/tools/dns/lookup', ['hostname' => 'example.com', 'types' => ['A']])->assertOk();

    expect(config('telemetry.enabled'))->toBeFalse();
    Http::assertSent(fn (Request $request) => !$request->hasHeader('traceparent'));
});

/**
 * @param array<string, mixed> $arguments
 */
function callMcpTool(string $name, array $arguments): void
{
    $version = '2026-07-28';

    test()->postJson('/api/v1/mcp', [
        'jsonrpc' => '2.0',
        'id' => 1,
        'method' => 'tools/call',
        'params' => [
            'name' => $name,
            'arguments' => $arguments,
            '_meta' => ['io.modelcontextprotocol/protocolVersion' => $version, 'io.modelcontextprotocol/clientCapabilities' => []],
        ],
    ], ['MCP-Protocol-Version' => $version, 'Mcp-Method' => 'tools/call', 'Mcp-Name' => $name])->assertOk();
}

it('traces each MCP tool call by tool and outcome, never by its arguments', function () {
    $exporter = recordSpans();
    fakeNetkit();

    callMcpTool('dns_lookup', ['hostname' => 'secret-label-1234.example.com', 'types' => ['A']]);

    $span = spanNamed($exporter, 'execute_tool dns_lookup');
    $server = spanNamed($exporter, 'POST /api/v1/mcp');

    expect($span->getParentSpanId())->toBe($server->getSpanId())
        ->and($span->getAttributes()->toArray())->toMatchArray([
            'gen_ai.operation.name' => 'execute_tool',
            'gen_ai.tool.name' => 'dns_lookup',
            'helpmedev.mcp.outcome' => 'ok',
        ])
        ->and(json_encode($span->getAttributes()->toArray()))->not->toContain('secret-label-1234');

    // The netkit call made by the tool is a child of the tool span.
    expect(spanNamed($exporter, 'netkit dns.lookup')->getParentSpanId())->toBe($span->getSpanId());
});

it('records rejected tool arguments as an outcome on the span', function () {
    $exporter = recordSpans();

    callMcpTool('dns_lookup', ['hostname' => 'not a host', 'types' => ['A']]);

    expect(spanNamed($exporter, 'execute_tool dns_lookup')->getAttributes()->get('helpmedev.mcp.outcome'))->toBe('invalid_input');
});

it('records one span per ingestion run with the source and outcome, and no URL, title or credential', function () {
    config(['helpmedev.content.credentials.github_token' => 'ghp_topsecret', 'helpmedev.content.fetch_max_attempts' => 1]);
    $exporter = recordSpans();

    fakeSources(['https://blog.example.org/feed.xml' => rssXml([['title' => 'Laravel 13 queue news', 'link' => 'https://blog.example.org/private-looking-path', 'categories' => ['laravel']]])]);
    app(IngestionService::class)->run(rssSource(attributes: ['slug' => 'my-blog']));

    $ingest = spanNamed($exporter, 'content.ingest')->getAttributes()->toArray();
    $fetch = spanNamed($exporter, 'content.fetch')->getAttributes()->toArray();

    expect($ingest)->toMatchArray([
        'helpmedev.content.source' => 'my-blog',
        'helpmedev.content.connector' => 'rss',
        'helpmedev.content.outcome' => 'success',
        'helpmedev.content.fetched' => 1,
        'helpmedev.content.created' => 1,
        'helpmedev.content.duplicates' => 0,
    ])->and($fetch)->toMatchArray(['helpmedev.content.source' => 'my-blog']);

    $everything = json_encode(array_map(fn (ImmutableSpan $span) => $span->getAttributes()->toArray(), spans($exporter)));

    expect($everything)->not->toContain('private-looking-path')
        ->and($everything)->not->toContain('Laravel 13')
        ->and($everything)->not->toContain('ghp_topsecret')
        ->and($everything)->not->toContain('feed.xml');
})->skip(fn () => !extension_loaded('pdo_pgsql'), 'Needs the database.');
