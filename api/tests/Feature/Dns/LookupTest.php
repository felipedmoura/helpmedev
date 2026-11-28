<?php

use App\Events\Dns\DnsLookupPerformed;
use App\Http\Integrations\Netkit\NetkitClient;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;

const LOOKUP_URI = '/api/v1/tools/dns/lookup';

it('resolves records through netkit', function () {
    fakeNetkit();

    $this->postJson(LOOKUP_URI, ['hostname' => 'example.com', 'types' => ['MX', 'A']])
        ->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertExactJson([
            'data' => [
                'hostname' => 'example.com',
                'cached' => false,
                'duration_ms' => 12,
                'results' => [
                    ['type' => 'A', 'status' => 'ok', 'records' => [['value' => '93.184.215.14', 'priority' => null]]],
                    ['type' => 'MX', 'status' => 'ok', 'records' => [['value' => 'mail.example.com.', 'priority' => 10]]],
                ],
            ],
        ]);

    Http::assertSent(fn (Request $request) => $request->url() === 'http://netkit.test/v1/dns/lookup'
        && $request['hostname'] === 'example.com'
        && $request['types'] === ['A', 'MX']
        && $request->hasHeader(NetkitClient::TOKEN_HEADER, 'testing-token')
        && $request->hasHeader('X-Request-Id'));
});

it('normalizes the hostname before resolving', function () {
    fakeNetkit();

    $this->postJson(LOOKUP_URI, ['hostname' => '  Example.COM. ', 'types' => ['A']])->assertOk();

    Http::assertSent(fn (Request $request) => $request['hostname'] === 'example.com');
});

it('serves identical lookups from cache', function () {
    fakeNetkit();
    $payload = ['hostname' => 'example.com', 'types' => ['A', 'MX']];

    $this->postJson(LOOKUP_URI, $payload)->assertJsonPath('data.cached', false);
    $this->postJson(LOOKUP_URI, ['hostname' => 'example.com', 'types' => ['MX', 'A']])->assertJsonPath('data.cached', true);

    Http::assertSentCount(1);
});

it('dispatches an audit event without the hostname', function () {
    Event::fake([DnsLookupPerformed::class]);
    fakeNetkit();

    $this->postJson(LOOKUP_URI, ['hostname' => 'example.com', 'types' => ['A']])->assertOk();

    Event::assertDispatched(fn (DnsLookupPerformed $event) => $event->types[0]->value === 'A'
        && $event->cached === false
        && !in_array('example.com', get_object_vars($event), true));
});

it('rejects invalid input', function (array $payload, string $field) {
    fakeNetkit();

    $this->postJson(LOOKUP_URI, $payload)
        ->assertUnprocessable()
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonValidationErrors($field);

    Http::assertNothingSent();
})->with([
    'missing hostname' => [['types' => ['A']], 'hostname'],
    'ip literal' => [['hostname' => '10.0.0.1', 'types' => ['A']], 'hostname'],
    'internal name' => [['hostname' => 'redis', 'types' => ['A']], 'hostname'],
    'reserved suffix' => [['hostname' => 'printer.local', 'types' => ['A']], 'hostname'],
    'no types' => [['hostname' => 'example.com', 'types' => []], 'types'],
    'unknown type' => [['hostname' => 'example.com', 'types' => ['PTR']], 'types.0'],
    'duplicate type' => [['hostname' => 'example.com', 'types' => ['A', 'A']], 'types.0'],
    'not a list' => [['hostname' => 'example.com', 'types' => 'A'], 'types'],
]);

it('localizes validation messages', function () {
    $this->postJson(LOOKUP_URI, ['types' => ['A']], ['Accept-Language' => 'pt-BR'])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Os dados informados são inválidos.')
        ->assertJsonPath('errors.hostname.0', 'O campo nome do host é obrigatório.');
});

it('answers 503 when netkit is unreachable', function () {
    Http::fake(['netkit.test/*' => Http::failedConnection()]);

    $this->postJson(LOOKUP_URI, ['hostname' => 'example.com', 'types' => ['A']])
        ->assertServiceUnavailable()
        ->assertJsonStructure(['message', 'code', 'request_id'])
        ->assertJsonPath('code', 'service_unavailable');
});

it('answers 503 when netkit breaks its contract', function (mixed $body, int $status) {
    fakeNetkit($body, $status);

    $this->postJson(LOOKUP_URI, ['hostname' => 'example.com', 'types' => ['A']])
        ->assertServiceUnavailable()
        ->assertJsonPath('code', 'service_unavailable');
})->with([
    'server error' => [['error' => ['code' => 'internal']], 500],
    'unknown status' => [netkitLookupPayload(results: [['type' => 'A', 'status' => 'weird', 'records' => []]]), 200],
    'missing fields' => [['hostname' => 'example.com'], 200],
]);

it('rate limits lookups per client', function () {
    fakeNetkit();
    $limit = (int) config('helpmedev.rate_limits.dns_lookup');

    for ($i = 0; $i < $limit; $i++) {
        $this->postJson(LOOKUP_URI, ['hostname' => 'example.com', 'types' => ['A']])->assertOk();
    }

    $this->postJson(LOOKUP_URI, ['hostname' => 'example.com', 'types' => ['A']])
        ->assertTooManyRequests()
        ->assertHeader('Retry-After')
        ->assertJsonPath('code', 'rate_limited');
});
