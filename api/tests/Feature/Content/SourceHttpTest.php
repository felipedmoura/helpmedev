<?php

use App\Enums\Content\IngestionErrorCode;
use App\Exceptions\Content\SourceFailedException;
use App\Http\Integrations\Netkit\NetkitClient;
use App\Services\Content\Connectors\SourceHttp;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;

/**
 * @param list<mixed> $responses Netkit answers in order; the last one repeats.
 * @param list<int> $slept Receives the microseconds each backoff waited.
 */
function sourceHttpWith(array $responses, array &$slept = []): SourceHttp
{
    Http::swap(new Factory);
    Http::preventStrayRequests();

    $sequence = Http::sequence();

    foreach ($responses as $response) {
        $sequence->push(...$response);
    }

    Http::fake(['netkit.test/v1/fetch' => $sequence->whenEmpty(Http::response(...end($responses)))]);

    return new SourceHttp(app(NetkitClient::class), ['api.example.org'], static function (int $microseconds) use (&$slept): void {
        $slept[] = $microseconds;
    });
}

function ok(string $body = '{}', array $extra = []): array
{
    return [[...netkitFetchPayload(200, $body), ...$extra]];
}

function sourceError(string $reason): array
{
    return [['error' => ['code' => 'source_unavailable', 'message' => $reason]], 502];
}

function fails(Closure $call): SourceFailedException
{
    try {
        $call();
    } catch (SourceFailedException $e) {
        return $e;
    }

    throw new RuntimeException('Expected a SourceFailedException.');
}

beforeEach(function () {
    config(['helpmedev.content.fetch_max_attempts' => 3, 'helpmedev.content.host_requests_per_minute' => 30]);
    RateLimiter::clear('content.host:api.example.org');
});

it('returns a successful answer and builds the query string', function () {
    $http = sourceHttpWith([ok('{"a":1}')]);

    $result = $http->get('https://api.example.org/items', ['q' => 'topic:mcp stars:>5', 'page' => 2]);

    expect($result->body)->toBe('{"a":1}');

    Http::assertSent(fn (Request $request) => $request['url'] === 'https://api.example.org/items?q=topic%3Amcp%20stars%3A%3E5&page=2'
        && $request['allowed_hosts'] === ['api.example.org']);
});

it('appends to a query string the URL already has', function () {
    sourceHttpWith([ok()])->get('https://api.example.org/items?type=reviewed', ['page' => 2]);

    Http::assertSent(fn (Request $request) => $request['url'] === 'https://api.example.org/items?type=reviewed&page=2');
});

it('passes the credential and validators to the one request that needs them', function () {
    sourceHttpWith([ok()])->get('https://api.example.org/items', accept: 'application/vnd.github+json', authorization: 'Bearer t', etag: '"e"', lastModified: 'Mon, 01 Dec 2026 00:00:00 GMT');

    Http::assertSent(fn (Request $request) => $request['accept'] === 'application/vnd.github+json'
        && $request['headers'] === ['authorization' => 'Bearer t', 'if_none_match' => '"e"', 'if_modified_since' => 'Mon, 01 Dec 2026 00:00:00 GMT']);
});

it('returns 304 as a result so the connector can skip the run', function () {
    $result = sourceHttpWith([ok('', ['status' => 304])])->get('https://api.example.org/items');

    expect($result->isNotModified())->toBeTrue();
});

it('retries transient failures with growing, jittered waits and then succeeds', function () {
    $slept = [];
    $http = sourceHttpWith([sourceError('timeout'), sourceError('connect_failed'), ok('{"done":true}')], $slept);

    expect($http->get('https://api.example.org/items')->body)->toBe('{"done":true}')
        ->and($slept)->toHaveCount(2)
        ->and($slept[0])->toBeBetween(500_000, 750_000)
        ->and($slept[1])->toBeBetween(1_000_000, 1_250_000);

    Http::assertSentCount(3);
});

it('gives up after the configured number of attempts', function (int $attempts) {
    config(['helpmedev.content.fetch_max_attempts' => $attempts]);
    $slept = [];
    $http = sourceHttpWith([sourceError('timeout')], $slept);

    $e = fails(fn () => $http->get('https://api.example.org/items'));

    expect($e->errorCode)->toBe(IngestionErrorCode::SourceUnavailable)
        ->and($slept)->toHaveCount($attempts - 1);

    Http::assertSentCount($attempts);
})->with([1, 2, 4]);

it('maps what netkit refused to a stable code and never retries it', function (array $answer, IngestionErrorCode $code) {
    $slept = [];
    $http = sourceHttpWith([$answer], $slept);

    expect(fails(fn () => $http->get('https://api.example.org/items'))->errorCode)->toBe($code)->and($slept)->toBe([]);

    Http::assertSentCount(1);
})->with([
    'blocked address' => [sourceError('blocked_address'), IngestionErrorCode::SourceUnavailable],
    'tls failure' => [sourceError('tls_failed'), IngestionErrorCode::SourceUnavailable],
    'too many redirects' => [sourceError('too_many_redirects'), IngestionErrorCode::SourceUnavailable],
    'host not allowed' => [[['error' => ['code' => 'host_not_allowed', 'message' => 'x']], 400], IngestionErrorCode::HostNotAllowed],
    'invalid request' => [[['error' => ['code' => 'invalid_request', 'message' => 'x']], 400], IngestionErrorCode::HostNotAllowed],
    'too large' => [[['error' => ['code' => 'response_too_large', 'message' => 'x']], 502], IngestionErrorCode::ResponseTooLarge],
    'not json or xml' => [[['error' => ['code' => 'unsupported_content_type', 'message' => 'x']], 502], IngestionErrorCode::UnsupportedContent],
]);

it('retries server errors and succeeds when the source recovers', function () {
    $slept = [];
    $http = sourceHttpWith([ok('', ['status' => 503]), ok('{"ok":1}')], $slept);

    expect($http->get('https://api.example.org/items')->body)->toBe('{"ok":1}')->and($slept)->toHaveCount(1);
});

it('honors a short Retry-After on a server error but never waits long inside a run', function () {
    $slept = [];
    $http = sourceHttpWith([ok('', ['status' => 503, 'retry_after' => 2]), ok('{}')], $slept);
    $http->get('https://api.example.org/items');

    $long = [];
    $http = sourceHttpWith([ok('', ['status' => 503, 'retry_after' => 600]), ok('{}')], $long);
    $http->get('https://api.example.org/items');

    expect($slept[0])->toBeBetween(2_000_000, 2_250_000)->and($long[0])->toBeBetween(5_000_000, 5_250_000);
});

it('reports a persistent server error as a source error', function () {
    $e = fails(fn () => sourceHttpWith([ok('', ['status' => 502])])->get('https://api.example.org/items'));

    expect($e->errorCode)->toBe(IngestionErrorCode::SourceError);
});

it('does not retry rate limiting and passes the wait on', function () {
    $slept = [];
    $http = sourceHttpWith([ok('', ['status' => 429, 'retry_after' => 120])], $slept);

    $e = fails(fn () => $http->get('https://api.example.org/items'));

    expect($e->errorCode)->toBe(IngestionErrorCode::RateLimited)->and($e->retryAfter)->toBe(120)->and($slept)->toBe([]);

    Http::assertSentCount(1);
});

it('treats an exhausted GitHub-style quota (403 with none remaining) as rate limiting', function () {
    $e = fails(fn () => sourceHttpWith([ok('', ['status' => 403, 'rate_limit_remaining' => 0, 'retry_after' => 300])])->get('https://api.example.org/items'));

    expect($e->errorCode)->toBe(IngestionErrorCode::RateLimited)->and($e->retryAfter)->toBe(300);
});

it('treats other 401 and 403 answers as an authorization problem, and 404 as a source error, without retrying', function (int $status, IngestionErrorCode $code) {
    $http = sourceHttpWith([ok('', ['status' => $status])]);

    expect(fails(fn () => $http->get('https://api.example.org/items'))->errorCode)->toBe($code);

    Http::assertSentCount(1);
})->with([
    '401' => [401, IngestionErrorCode::Unauthorized],
    '403' => [403, IngestionErrorCode::Unauthorized],
    '404' => [404, IngestionErrorCode::SourceError],
    '410' => [410, IngestionErrorCode::SourceError],
]);

it('reports an unavailable netkit without retrying', function (Closure $answer) {
    Http::swap(new Factory);
    Http::preventStrayRequests();

    // Counted in the stub: a request that throws is not recorded by the HTTP client.
    $calls = 0;
    Http::fake(['netkit.test/v1/fetch' => function () use (&$calls, $answer) {
        $calls++;

        return $answer();
    }]);

    $slept = [];
    $http = new SourceHttp(app(NetkitClient::class), ['api.example.org'], static function (int $us) use (&$slept): void {
        $slept[] = $us;
    });

    expect(fails(fn () => $http->get('https://api.example.org/items'))->errorCode)->toBe(IngestionErrorCode::NetkitUnavailable)
        ->and($slept)->toBe([])
        ->and($calls)->toBe(1);
})->with([
    'unreachable' => [fn () => throw new ConnectionException('refused')],
    'fetching disabled' => [fn () => Http::response(['error' => ['code' => 'not_found']], 404)],
    'internal error' => [fn () => Http::response(['error' => ['code' => 'internal_error']], 500)],
]);

it('remembers how much quota the source says is left', function () {
    $http = sourceHttpWith([ok('{}', ['rate_limit_remaining' => 7])]);

    expect($http->rateLimitRemaining)->toBeNull();

    $http->get('https://api.example.org/items');

    expect($http->rateLimitRemaining)->toBe(7);
});

it('stops a host from being hammered across sources and keeps hosts independent', function () {
    config(['helpmedev.content.host_requests_per_minute' => 3]);
    RateLimiter::clear('content.host:other.example.org');

    $http = sourceHttpWith([ok()]);

    foreach (range(1, 3) as $i) {
        $http->get('https://api.example.org/items');
    }

    $e = fails(fn () => $http->get('https://api.example.org/items'));

    expect($e->errorCode)->toBe(IngestionErrorCode::RateLimited)->and($e->retryAfter)->toBeBetween(1, 60);

    Http::assertSentCount(3);

    // Another host has its own budget, and a budget spent on a refused request is not refunded by a retry.
    $other = new SourceHttp(app(NetkitClient::class), ['other.example.org'], static fn (int $us) => null);
    $other->get('https://other.example.org/items');

    Http::assertSentCount(4);
});

it('counts a request once even when it is retried', function () {
    config(['helpmedev.content.host_requests_per_minute' => 2]);
    $http = sourceHttpWith([sourceError('timeout'), sourceError('timeout'), ok()]);

    $http->get('https://api.example.org/items');
    $http->get('https://api.example.org/items');

    expect(fails(fn () => $http->get('https://api.example.org/items'))->errorCode)->toBe(IngestionErrorCode::RateLimited);
});
