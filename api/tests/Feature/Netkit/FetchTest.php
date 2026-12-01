<?php

use App\Data\Netkit\FetchData;
use App\Exceptions\Netkit\FetchFailedException;
use App\Exceptions\Netkit\NetkitUnavailableException;
use App\Http\Integrations\Netkit\NetkitClient;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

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

function fetchData(): FetchData
{
    return new FetchData(url: 'https://hn.algolia.com/api/v1/search', allowedHosts: ['hn.algolia.com']);
}

it('returns what the source answered', function () {
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/fetch' => Http::response(netkitFetchPayload())]);

    $result = app(NetkitClient::class)->fetch(fetchData());

    expect($result->isSuccessful())->toBeTrue()
        ->and($result->body)->toBe('{"hits":[]}')
        ->and($result->contentType)->toBe('application/json')
        ->and($result->etag)->toBe('"abc"')
        ->and($result->rateLimitRemaining)->toBe(9990)
        ->and($result->retryAfter)->toBeNull();
});

it('sends only the fields it has, with the internal token', function () {
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/fetch' => Http::response(netkitFetchPayload())]);

    app(NetkitClient::class)->fetch(fetchData());
    app(NetkitClient::class)->fetch(new FetchData(
        url: 'https://api.github.com/search/repositories',
        allowedHosts: ['api.github.com'],
        accept: 'application/vnd.github+json',
        authorization: 'Bearer token',
        ifNoneMatch: '"e"',
    ));

    Http::assertSentInOrder([
        fn (Request $request) => $request->data() === ['url' => 'https://hn.algolia.com/api/v1/search', 'allowed_hosts' => ['hn.algolia.com']]
            && $request->hasHeader(NetkitClient::TOKEN_HEADER, 'testing-token'),
        fn (Request $request) => $request['headers'] === ['authorization' => 'Bearer token', 'if_none_match' => '"e"']
            && $request['accept'] === 'application/vnd.github+json',
    ]);
});

it('treats 304, 429 and 5xx answers of the source as results', function (int $status) {
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/fetch' => Http::response([...netkitFetchPayload($status, ''), 'retry_after' => 30])]);

    $result = app(NetkitClient::class)->fetch(fetchData());

    expect($result->status)->toBe($status)
        ->and($result->isSuccessful())->toBeFalse()
        ->and($result->isNotModified())->toBe($status === 304)
        ->and($result->isRateLimited())->toBe($status === 429)
        ->and($result->isServerError())->toBe($status >= 500)
        ->and($result->retryAfter)->toBe(30);
})->with([304, 429, 503]);

it('reports a source that cannot be fetched as a failed fetch, not an unavailable netkit', function (int $status, string $code, string $message) {
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/fetch' => Http::response(['error' => ['code' => $code, 'message' => $message]], $status)]);

    try {
        app(NetkitClient::class)->fetch(fetchData());
        $this->fail('Expected a FetchFailedException.');
    } catch (FetchFailedException $e) {
        expect($e->reason)->toBe($code)->and($e->detail)->toBe($message);
    }
})->with([
    'source down' => [502, 'source_unavailable', 'timeout'],
    'blocked address' => [502, 'source_unavailable', 'blocked_address'],
    'too large' => [502, 'response_too_large', 'response body is too large'],
    'wrong type' => [502, 'unsupported_content_type', 'response content type is not supported'],
    'host not allowed' => [400, 'host_not_allowed', 'host is not in the allow-list'],
]);

it('treats netkit itself failing as unavailable', function (Closure $fake) {
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/fetch' => $fake]);

    app(NetkitClient::class)->fetch(fetchData());
})->throws(NetkitUnavailableException::class)->with([
    'fetching disabled (no route)' => [fn () => Http::response(['error' => ['code' => 'not_found']], 404)],
    'internal error' => [fn () => Http::response(['error' => ['code' => 'internal_error']], 500)],
    'bad token' => [fn () => Http::response(['error' => ['code' => 'unauthorized']], 401)],
    'not json' => [fn () => Http::response('<html>', 200)],
    'broken contract' => [fn () => Http::response(['status' => 'ok'], 200)],
    'unreachable' => [fn () => throw new ConnectionException('refused')],
]);
