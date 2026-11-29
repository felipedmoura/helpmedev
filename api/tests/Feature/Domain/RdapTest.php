<?php

use App\Events\Domain\DomainRdapPerformed;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;

const RDAP_URI = '/api/v1/tools/domain/rdap';

/**
 * @return array<string, mixed>
 */
function netkitRdapPayload(): array
{
    return [
        'domain' => 'example.com',
        'registrar' => 'Example Registrar, Inc.',
        'status' => ['client transfer prohibited'],
        'registered_at' => '1995-08-14T04:00:00Z',
        'expires_at' => '2027-08-13T04:00:00Z',
        'updated_at' => '2026-08-14T07:01:38Z',
        'nameservers' => ['a.iana-servers.net', 'b.iana-servers.net'],
        'dnssec' => true,
        'source' => 'rdap.verisign.com',
    ];
}

function fakeRdap(mixed $payload = null, int $status = 200): void
{
    Http::preventStrayRequests();
    Http::fake(['netkit.test/v1/rdap/domain' => Http::response($payload ?? netkitRdapPayload(), $status)]);
}

it('returns the registration data found by netkit', function () {
    fakeRdap();

    $this->postJson(RDAP_URI, ['hostname' => ' Example.COM. '])
        ->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertExactJson(['data' => [
            'outcome' => 'found',
            'domain' => 'example.com',
            'cached' => false,
            'registrar' => 'Example Registrar, Inc.',
            'status' => ['client transfer prohibited'],
            'registered_at' => '1995-08-14T04:00:00Z',
            'expires_at' => '2027-08-13T04:00:00Z',
            'updated_at' => '2026-08-14T07:01:38Z',
            'nameservers' => ['a.iana-servers.net', 'b.iana-servers.net'],
            'dnssec' => true,
            'source' => 'rdap.verisign.com',
        ]]);

    Http::assertSent(fn (Request $request) => $request->url() === 'http://netkit.test/v1/rdap/domain' && $request['domain'] === 'example.com');
});

it('reports unregistered domains and unsupported TLDs as ordinary outcomes', function (int $status, string $code, string $outcome) {
    fakeRdap(['error' => ['code' => $code, 'message' => 'x']], $status);

    $this->postJson(RDAP_URI, ['hostname' => 'nothing-here.com'])
        ->assertOk()
        ->assertJsonPath('data.outcome', $outcome)
        ->assertJsonPath('data.domain', 'nothing-here.com')
        ->assertJsonPath('data.registrar', null)
        ->assertJsonPath('data.nameservers', []);
})->with([
    'not registered' => [404, 'not_found', 'not_registered'],
    'unsupported tld' => [422, 'unsupported_tld', 'unsupported_tld'],
]);

it('caches answers and dispatches an audit event without the domain', function () {
    Event::fake([DomainRdapPerformed::class]);
    fakeRdap();

    $this->postJson(RDAP_URI, ['hostname' => 'example.com'])->assertJsonPath('data.cached', false);
    $this->postJson(RDAP_URI, ['hostname' => 'example.com'])->assertJsonPath('data.cached', true);

    Http::assertSentCount(1);
    Event::assertDispatched(DomainRdapPerformed::class, fn (DomainRdapPerformed $event) => $event->outcome === 'found'
        && !in_array('example.com', get_object_vars($event), true));
});

it('rejects names that are not registrable public domains', function (string $hostname) {
    fakeRdap();

    $this->postJson(RDAP_URI, ['hostname' => $hostname])->assertUnprocessable()->assertJsonValidationErrors('hostname');

    Http::assertNothingSent();
})->with(['ip' => '10.0.0.1', 'single label' => 'localhost', 'internal' => 'vault.internal', 'service label' => '_dmarc.example.com', 'underscore' => 'a_b.example.com']);

it('answers 503 when the registry is unreachable or netkit breaks its contract', function (mixed $body, int $status) {
    fakeRdap($body, $status);

    $this->postJson(RDAP_URI, ['hostname' => 'example.com'])->assertServiceUnavailable()->assertJsonPath('code', 'service_unavailable');
})->with([
    'registry down' => [['error' => ['code' => 'registry_unavailable']], 502],
    'server error' => [['error' => ['code' => 'internal_error']], 500],
    'unknown error code' => [['error' => ['code' => 'weird']], 404],
    'malformed' => [['domain' => 'example.com'], 200],
]);

it('rate limits lookups per client', function () {
    fakeRdap();

    for ($i = 0; $i < (int) config('helpmedev.rate_limits.domain_rdap'); $i++) {
        $this->postJson(RDAP_URI, ['hostname' => "site{$i}.com"])->assertOk();
    }

    $this->postJson(RDAP_URI, ['hostname' => 'other.com'])->assertTooManyRequests();
});
