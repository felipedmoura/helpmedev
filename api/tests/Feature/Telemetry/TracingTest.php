<?php

use App\Jobs\Health\ProbeDependenciesJob;
use App\Telemetry\Tracing;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Context;
use Illuminate\Support\Facades\Http;
use OpenTelemetry\API\Trace\SpanKind;
use OpenTelemetry\API\Trace\TracerProviderInterface;
use OpenTelemetry\SDK\Trace\ImmutableSpan;
use OpenTelemetry\SDK\Trace\SpanExporter\InMemoryExporter;
use OpenTelemetry\SDK\Trace\SpanProcessor\SimpleSpanProcessor;
use OpenTelemetry\SDK\Trace\TracerProvider;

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
