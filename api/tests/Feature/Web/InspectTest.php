<?php

use App\Events\Web\WebInspected;
use App\Http\Integrations\Netkit\NetkitClient;
use App\Rules\PublicUrl;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;

const INSPECT_URI = '/api/v1/tools/web/inspect';

/**
 * @return array<string, mixed>
 */
function netkitInspectPayload(): array
{
    return [
        'url' => 'https://example.com',
        'final_url' => 'https://www.example.com/',
        'duration_ms' => 210,
        'too_many_redirects' => false,
        'hops' => [
            [
                'url' => 'https://example.com',
                'status' => 301,
                'status_text' => 'Moved Permanently',
                'protocol' => 'HTTP/1.1',
                'duration_ms' => 90,
                'headers' => ['location' => 'https://www.example.com/', 'server' => 'nginx'],
                'location' => 'https://www.example.com/',
                'tls' => [
                    'version' => 'TLS 1.3', 'cipher_suite' => 'TLS_AES_128_GCM_SHA256', 'trusted' => true, 'subject' => 'CN=example.com',
                    'issuer' => 'CN=R11,O=Let\'s Encrypt', 'not_before' => '2026-10-01T00:00:00Z', 'not_after' => '2027-01-01T00:00:00Z',
                    'days_left' => 34, 'dns_names' => ['example.com', 'www.example.com'], 'key_type' => 'ECDSA P-256',
                    'signature_algorithm' => 'ECDSA-SHA384', 'serial' => 'abc123', 'sha256' => str_repeat('a', 64), 'chain_length' => 3,
                ],
            ],
            ['url' => 'https://www.example.com/', 'status' => 200, 'status_text' => 'OK', 'protocol' => 'HTTP/1.1', 'duration_ms' => 120, 'headers' => ['content-type' => 'text/html']],
        ],
    ];
}

function fakeInspect(mixed $payload = null, int $status = 200): void
{
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/web/inspect' => Http::response($payload ?? netkitInspectPayload(), $status)]);
}

it('inspects a URL through netkit and returns the chain with TLS details', function () {
    fakeInspect();

    $this->postJson(INSPECT_URI, ['url' => 'Example.com'])
        ->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('data.final_url', 'https://www.example.com/')
        ->assertJsonPath('data.hops.0.status', 301)
        ->assertJsonPath('data.hops.0.tls.trusted', true)
        ->assertJsonPath('data.hops.0.tls.days_left', 34)
        ->assertJsonPath('data.hops.1.tls', null)
        ->assertJsonPath('data.hops.1.headers.content-type', 'text/html');

    Http::assertSent(fn (Request $request) => $request->url() === 'http://netkit.test/v1/web/inspect'
        && $request['url'] === 'https://Example.com'
        && $request->hasHeader(NetkitClient::TOKEN_HEADER, 'testing-token'));
});

it('does not cache results and keeps the URL out of the audit event', function () {
    Event::fake([WebInspected::class]);
    fakeInspect();

    $this->postJson(INSPECT_URI, ['url' => 'https://example.com'])->assertOk();
    $this->postJson(INSPECT_URI, ['url' => 'https://example.com'])->assertOk();

    Http::assertSentCount(2);
    Event::assertDispatched(WebInspected::class, fn (WebInspected $event) => $event->hops === 2
        && $event->finalStatus === 200
        && $event->failed === false
        && !in_array('https://example.com', get_object_vars($event), true));
});

it('reports hops that failed instead of failing the request', function () {
    $payload = ['url' => 'https://example.com', 'final_url' => 'https://example.com', 'duration_ms' => 5, 'hops' => [
        ['url' => 'https://example.com', 'duration_ms' => 5, 'error' => 'blocked_address'],
    ]];
    fakeInspect($payload);

    $this->postJson(INSPECT_URI, ['url' => 'https://example.com'])
        ->assertOk()
        ->assertJsonPath('data.hops.0.error', 'blocked_address')
        ->assertJsonPath('data.hops.0.status', null);
});

it('rejects URLs that must never be fetched', function (string $url) {
    fakeInspect();

    $this->postJson(INSPECT_URI, ['url' => $url])
        ->assertUnprocessable()
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonValidationErrors('url');

    Http::assertNothingSent();
})->with([
    'loopback' => 'http://127.0.0.1/',
    'private ip' => 'http://10.0.0.5/admin',
    'metadata service' => 'http://169.254.169.254/latest/meta-data/',
    'ipv6 literal' => 'http://[::1]/',
    'single label' => 'http://redis/',
    'internal suffix' => 'https://vault.internal/',
    'localhost' => 'http://localhost:8080/',
    'credentials' => 'https://user:pass@example.com/',
    'ssh port' => 'http://example.com:22/',
    'database port' => 'http://example.com:5432/',
    'file scheme' => 'file:///etc/passwd',
    'gopher scheme' => 'gopher://example.com/',
    'decimal ip' => 'http://2130706433/',
    'too long' => 'https://example.com/'.str_repeat('a', 2100),
]);

it('requires a URL', function () {
    fakeInspect();

    $this->postJson(INSPECT_URI, [])->assertUnprocessable()->assertJsonValidationErrors('url');
});

it('localizes validation messages', function () {
    $this->postJson(INSPECT_URI, ['url' => 'http://10.0.0.1'], ['Accept-Language' => 'pt-BR'])
        ->assertUnprocessable()
        ->assertJsonPath('errors.url.0', 'O campo URL deve ser um endereço web público, como https://exemplo.com.br.');
});

it('answers 503 when netkit is unreachable or breaks its contract', function (mixed $body, int $status) {
    fakeInspect($body, $status);

    $this->postJson(INSPECT_URI, ['url' => 'https://example.com'])
        ->assertServiceUnavailable()
        ->assertJsonPath('code', 'service_unavailable');
})->with([
    'server error' => [['error' => ['code' => 'internal_error']], 500],
    'no hops' => [['url' => 'x', 'final_url' => 'x', 'duration_ms' => 1, 'hops' => []], 200],
    'bad tls' => [['url' => 'x', 'final_url' => 'x', 'duration_ms' => 1, 'hops' => [['url' => 'x', 'duration_ms' => 1, 'tls' => ['version' => 1]]]], 200],
]);

it('rate limits inspections per client', function () {
    fakeInspect();
    $limit = (int) config('helpmedev.rate_limits.web_inspect');

    for ($i = 0; $i < $limit; $i++) {
        $this->postJson(INSPECT_URI, ['url' => 'https://example.com'])->assertOk();
    }

    $this->postJson(INSPECT_URI, ['url' => 'https://example.com'])->assertTooManyRequests();
});

it('normalizes URLs like a browser would', function () {
    expect(PublicUrl::normalize('  example.com/a '))->toBe('https://example.com/a')
        ->and(PublicUrl::normalize('http://example.com'))->toBe('http://example.com')
        ->and(PublicUrl::passes('example.org:8443/path?q=1'))->toBeTrue()
        ->and(PublicUrl::passes('http://xn--bcher-kva.de'))->toBeTrue()
        ->and(PublicUrl::passes('http://example.org:8081'))->toBeFalse();
});
