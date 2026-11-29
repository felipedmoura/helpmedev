<?php

use App\Events\Dns\DnsReversePerformed;
use App\Rules\PublicIp;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;

const REVERSE_URI = '/api/v1/tools/dns/reverse';

/**
 * @return array<string, mixed>
 */
function netkitReversePayload(string $status = 'ok'): array
{
    return [
        'ip' => '1.1.1.1',
        'status' => $status,
        'duration_ms' => 9,
        'names' => $status === 'ok' ? [['name' => 'one.one.one.one', 'confirmed' => true], ['name' => 'fake.example.org', 'confirmed' => false]] : [],
    ];
}

function fakeReverse(mixed $payload = null, int $status = 200): void
{
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/dns/reverse' => Http::response($payload ?? netkitReversePayload(), $status)]);
}

it('returns the PTR names with forward confirmation', function () {
    fakeReverse();

    $this->postJson(REVERSE_URI, ['ip' => ' 1.1.1.1 '])
        ->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertExactJson(['data' => [
            'ip' => '1.1.1.1',
            'status' => 'ok',
            'cached' => false,
            'duration_ms' => 9,
            'names' => [['name' => 'one.one.one.one', 'confirmed' => true], ['name' => 'fake.example.org', 'confirmed' => false]],
        ]]);

    Http::assertSent(fn (Request $request) => $request->url() === 'http://netkit.test/v1/dns/reverse' && $request['ip'] === '1.1.1.1');
});

it('reports addresses without a PTR record as an ordinary outcome', function () {
    fakeReverse(netkitReversePayload('not_found'));

    $this->postJson(REVERSE_URI, ['ip' => '8.8.4.4'])->assertOk()->assertJsonPath('data.status', 'not_found')->assertJsonPath('data.names', []);
});

it('caches answers and keeps the address out of the audit event', function () {
    Event::fake([DnsReversePerformed::class]);
    fakeReverse();

    $this->postJson(REVERSE_URI, ['ip' => '1.1.1.1'])->assertJsonPath('data.cached', false);
    $this->postJson(REVERSE_URI, ['ip' => '1.1.1.1'])->assertJsonPath('data.cached', true);

    Http::assertSentCount(1);
    Event::assertDispatched(DnsReversePerformed::class, fn (DnsReversePerformed $event) => $event->names === 2
        && !in_array('1.1.1.1', get_object_vars($event), true));
});

it('rejects addresses that are not public', function (string $ip) {
    fakeReverse();

    $this->postJson(REVERSE_URI, ['ip' => $ip])->assertUnprocessable()->assertJsonValidationErrors('ip');

    Http::assertNothingSent();
})->with([
    'private' => '10.0.0.1',
    'private 192' => '192.168.1.10',
    'loopback' => '127.0.0.1',
    'link local' => '169.254.169.254',
    'ipv6 loopback' => '::1',
    'ipv6 unique local' => 'fd00::1',
    'ipv4 mapped' => '::ffff:127.0.0.1',
    'cgnat' => '100.64.10.1',
    'hostname' => 'example.com',
    'garbage' => 'not an ip',
]);

it('localizes the validation message', function () {
    $this->postJson(REVERSE_URI, ['ip' => '10.0.0.1'], ['Accept-Language' => 'pt-BR'])
        ->assertUnprocessable()
        ->assertJsonPath('errors.ip.0', 'O campo endereço IP deve ser um endereço IPv4 ou IPv6 público, como 1.1.1.1.');
});

it('answers 503 when netkit fails or breaks its contract', function (mixed $body, int $status) {
    fakeReverse($body, $status);

    $this->postJson(REVERSE_URI, ['ip' => '1.1.1.1'])->assertServiceUnavailable()->assertJsonPath('code', 'service_unavailable');
})->with([
    'server error' => [['error' => ['code' => 'internal_error']], 500],
    'bad status' => [['ip' => '1.1.1.1', 'status' => 'weird', 'duration_ms' => 1, 'names' => []], 200],
    'bad name' => [['ip' => '1.1.1.1', 'status' => 'ok', 'duration_ms' => 1, 'names' => [['name' => 1]]], 200],
]);

it('accepts public IPv6 and rejects reserved ranges in the rule', function () {
    expect(PublicIp::passes('2606:4700:4700::1111'))->toBeTrue()
        ->and(PublicIp::passes('8.8.8.8'))->toBeTrue()
        ->and(PublicIp::passes('100.64.0.1'))->toBeFalse()
        ->and(PublicIp::passes('100.128.0.1'))->toBeTrue()
        ->and(PublicIp::passes('198.19.255.255'))->toBeFalse()
        ->and(PublicIp::passes('2001:db8::1'))->toBeFalse()
        ->and(PublicIp::passes('2002:808:808::1'))->toBeFalse()
        ->and(PublicIp::passes('0.0.0.0'))->toBeFalse()
        ->and(PublicIp::passes('240.0.0.1'))->toBeFalse();
});
