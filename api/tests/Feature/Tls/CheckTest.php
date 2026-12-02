<?php

use App\Events\Tls\TlsChecked;
use App\Http\Integrations\Netkit\NetkitClient;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;

const TLS_CHECK_URI = '/api/v1/tools/tls/check';

/**
 * @return array<string, mixed>
 */
function netkitTlsPayload(): array
{
    return [
        'host' => 'example.com',
        'port' => 443,
        'duration_ms' => 180,
        'session' => ['version' => 'TLS 1.3', 'cipher_suite' => 'TLS_AES_128_GCM_SHA256', 'alpn' => 'h2', 'ocsp_stapled' => false],
        'trust' => ['trusted' => true, 'hostname_matches' => true],
        'chain' => [[
            'subject' => 'CN=example.com', 'issuer' => 'CN=R11,O=Let\'s Encrypt', 'not_before' => '2026-10-01T00:00:00Z',
            'not_after' => '2027-01-01T00:00:00Z', 'days_left' => 34, 'dns_names' => ['example.com'], 'ip_addresses' => [],
            'key_type' => 'ECDSA P-256', 'signature_algorithm' => 'ECDSA-SHA384', 'serial' => 'ABC123', 'sha256' => str_repeat('a', 64),
            'is_ca' => false, 'pem' => "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n",
        ]],
        'protocols' => [
            ['name' => 'TLS 1.0', 'supported' => false], ['name' => 'TLS 1.1', 'supported' => false],
            ['name' => 'TLS 1.2', 'supported' => true], ['name' => 'TLS 1.3', 'supported' => true],
        ],
    ];
}

function fakeTls(mixed $payload = null, int $status = 200): void
{
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/tls/check' => Http::response($payload ?? netkitTlsPayload(), $status)]);
}

it('checks a host through netkit and returns session, trust, chain and protocols', function () {
    fakeTls();

    $this->postJson(TLS_CHECK_URI, ['hostname' => 'Example.com'])
        ->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('data.session.version', 'TLS 1.3')
        ->assertJsonPath('data.session.alpn', 'h2')
        ->assertJsonPath('data.trust.trusted', true)
        ->assertJsonPath('data.chain.0.days_left', 34)
        ->assertJsonPath('data.chain.0.pem', "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n")
        ->assertJsonPath('data.protocols.3.name', 'TLS 1.3')
        ->assertJsonPath('data.protocols.0.supported', false);

    Http::assertSent(fn (Request $request) => $request->url() === 'http://netkit.test/v1/tls/check'
        && $request['host'] === 'example.com'
        && $request['port'] === 443
        && $request->hasHeader(NetkitClient::TOKEN_HEADER, 'testing-token'));
});

it('accepts what people paste and keeps the port that was in it', function () {
    fakeTls();

    $this->postJson(TLS_CHECK_URI, ['hostname' => ' HTTPS://Example.com:8443/some/path?x=1 '])->assertOk();

    Http::assertSent(fn (Request $request) => $request['host'] === 'example.com' && $request['port'] === 8443);
});

it('prefers an explicit port over the one in the hostname', function () {
    fakeTls();

    $this->postJson(TLS_CHECK_URI, ['hostname' => 'example.com:8443', 'port' => 993])->assertOk();

    Http::assertSent(fn (Request $request) => $request['port'] === 993);
});

it('reports a failed handshake instead of failing the request', function () {
    fakeTls(['host' => 'example.com', 'port' => 443, 'duration_ms' => 12, 'error' => 'blocked_address', 'chain' => [], 'protocols' => []]);

    $this->postJson(TLS_CHECK_URI, ['hostname' => 'example.com'])
        ->assertOk()
        ->assertJsonPath('data.error', 'blocked_address')
        ->assertJsonPath('data.session', null)
        ->assertJsonPath('data.trust', null)
        ->assertJsonPath('data.chain', []);
});

it('does not cache results and keeps the host out of the audit event', function () {
    Event::fake([TlsChecked::class]);
    fakeTls();

    $this->postJson(TLS_CHECK_URI, ['hostname' => 'example.com'])->assertOk();
    $this->postJson(TLS_CHECK_URI, ['hostname' => 'example.com'])->assertOk();

    Http::assertSentCount(2);
    Event::assertDispatched(TlsChecked::class, fn (TlsChecked $event) => $event->failed === false
        && $event->trusted === true
        && !in_array('example.com', get_object_vars($event), true));
});

it('rejects targets that must never be connected to', function (array $body) {
    fakeTls();

    $this->postJson(TLS_CHECK_URI, $body)
        ->assertUnprocessable()
        ->assertJsonPath('code', 'validation_failed');

    Http::assertNothingSent();
})->with([
    'loopback' => [['hostname' => '127.0.0.1']],
    'private ip' => [['hostname' => '10.0.0.5']],
    'metadata service' => [['hostname' => '169.254.169.254']],
    'ipv6 literal' => [['hostname' => '[::1]']],
    'single label' => [['hostname' => 'redis']],
    'internal suffix' => [['hostname' => 'vault.internal']],
    'localhost' => [['hostname' => 'localhost']],
    'credentials' => [['hostname' => 'user:pass@example.com']],
    'service label' => [['hostname' => '_dmarc.example.com']],
    'ssh port' => [['hostname' => 'example.com', 'port' => 22]],
    'smtp port' => [['hostname' => 'example.com', 'port' => 25]],
    'database port' => [['hostname' => 'example.com:5432']],
    'text port' => [['hostname' => 'example.com', 'port' => 'abc']],
    'missing host' => [[]],
    'too long' => [['hostname' => str_repeat('a', 250).'.com']],
]);

it('localizes validation messages', function () {
    $this->postJson(TLS_CHECK_URI, ['hostname' => '10.0.0.1'], ['Accept-Language' => 'pt-BR'])
        ->assertUnprocessable()
        ->assertJsonPath('errors.hostname.0', 'O nome do host deve ser um nome de domínio público, como example.com.');
});

it('answers 503 when netkit is unreachable or breaks its contract', function (mixed $body, int $status) {
    fakeTls($body, $status);

    $this->postJson(TLS_CHECK_URI, ['hostname' => 'example.com'])
        ->assertServiceUnavailable()
        ->assertJsonPath('code', 'service_unavailable');
})->with([
    'server error' => [['error' => ['code' => 'internal_error']], 500],
    'neither session nor error' => [['host' => 'example.com', 'port' => 443, 'duration_ms' => 1, 'chain' => [], 'protocols' => []], 200],
    'bad certificate' => [['host' => 'x', 'port' => 443, 'duration_ms' => 1, 'session' => ['version' => 'TLS 1.3', 'cipher_suite' => 'x', 'ocsp_stapled' => false], 'trust' => ['trusted' => true, 'hostname_matches' => true], 'chain' => [['subject' => 1]], 'protocols' => []], 200],
    'bad protocol' => [['host' => 'x', 'port' => 443, 'duration_ms' => 1, 'error' => 'timeout', 'chain' => [], 'protocols' => [['name' => 'TLS 1.3']]], 200],
]);

it('rate limits checks per client', function () {
    fakeTls();
    $limit = (int) config('helpmedev.rate_limits.tls_check');

    for ($i = 0; $i < $limit; $i++) {
        $this->postJson(TLS_CHECK_URI, ['hostname' => 'example.com'])->assertOk();
    }

    $this->postJson(TLS_CHECK_URI, ['hostname' => 'example.com'])->assertTooManyRequests();
});
