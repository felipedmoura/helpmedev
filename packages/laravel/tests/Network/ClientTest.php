<?php

declare(strict_types=1);

use HelpMeDev\Laravel\Facades\HelpMeDev;
use HelpMeDev\Laravel\Network\Enums\ApiErrorCode;
use HelpMeDev\Laravel\Network\Enums\DnsRecordType;
use HelpMeDev\Laravel\Network\Enums\DnsStatus;
use HelpMeDev\Laravel\Network\Enums\HopError;
use HelpMeDev\Laravel\Network\Enums\LookupOutcome;
use HelpMeDev\Laravel\Network\Exceptions\HelpMeDevException;
use HelpMeDev\Laravel\Network\Exceptions\RateLimitedException;
use HelpMeDev\Laravel\Network\Exceptions\ValidationFailedException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Http;

const API = 'https://api.test/api/v1';

beforeEach(function () {
    config(['helpmedev.base_url' => API]);
    app()->forgetInstance(HelpMeDev\Laravel\Network\HelpMeDevClient::class);
});

it('looks up DNS records and sends the app locale', function () {
    Http::fake([API.'/tools/dns/lookup' => Http::response(['data' => [
        'hostname' => 'example.com', 'cached' => false, 'duration_ms' => 42,
        'results' => [
            ['type' => 'MX', 'status' => 'ok', 'records' => [['value' => 'mail.example.com', 'priority' => 10]]],
            ['type' => 'TXT', 'status' => 'no_records', 'records' => []],
        ],
    ]])]);
    App::setLocale('pt');

    $lookup = HelpMeDev::dnsLookup('example.com', [DnsRecordType::Mx, 'txt']);

    expect($lookup->hostname)->toBe('example.com')
        ->and($lookup->values(DnsRecordType::Mx))->toBe(['mail.example.com'])
        ->and($lookup->for(DnsRecordType::Mx)->records[0]->priority)->toBe(10)
        ->and($lookup->for(DnsRecordType::Txt)->status)->toBe(DnsStatus::NoRecords)
        ->and($lookup->for(DnsRecordType::A))->toBeNull();

    Http::assertSent(fn (Request $request) => $request->method() === 'POST'
        && $request->url() === API.'/tools/dns/lookup'
        && $request['hostname'] === 'example.com'
        && $request['types'] === ['MX', 'TXT']
        && $request->header('Accept-Language') === ['pt']);
});

it('asks for every record type by default', function () {
    Http::fake(['*' => Http::response(['data' => ['hostname' => 'a.com', 'cached' => true, 'duration_ms' => 1, 'results' => []]])]);

    HelpMeDev::dnsLookup('a.com');

    Http::assertSent(fn (Request $request) => $request['types'] === ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT']);
});

it('resolves reverse DNS', function () {
    Http::fake(['*' => Http::response(['data' => [
        'ip' => '1.1.1.1', 'status' => 'ok', 'cached' => false, 'duration_ms' => 9,
        'names' => [['name' => 'one.one.one.one', 'confirmed' => true]],
    ]])]);

    $result = HelpMeDev::reverseDns('1.1.1.1');

    expect($result->status)->toBe(DnsStatus::Ok)
        ->and($result->names[0]->confirmed)->toBeTrue();
});

it('reads RDAP data', function () {
    Http::fake(['*' => Http::response(['data' => [
        'outcome' => 'found', 'domain' => 'example.com', 'cached' => false, 'registrar' => 'IANA',
        'status' => ['client delete prohibited'], 'registered_at' => '1995-08-14T04:00:00Z',
        'expires_at' => '2027-08-13T04:00:00Z', 'updated_at' => null,
        'nameservers' => ['a.iana-servers.net'], 'dnssec' => true, 'source' => 'rdap.verisign.com',
    ]])]);

    $rdap = HelpMeDev::domainRdap('example.com');

    expect($rdap->isRegistered())->toBeTrue()
        ->and($rdap->expiresAt->format('Y-m-d'))->toBe('2027-08-13')
        ->and($rdap->updatedAt)->toBeNull()
        ->and($rdap->dnssec)->toBeTrue();
});

it('returns "not found" lookups as ordinary results', function () {
    Http::fake(['*' => Http::response(['data' => ['outcome' => 'not_found', 'cep' => '99999999', 'cached' => false]])]);

    $cep = HelpMeDev::cep('99999-999');

    expect($cep->found())->toBeFalse()
        ->and($cep->outcome)->toBe(LookupOutcome::NotFound)
        ->and($cep->street)->toBeNull();
});

it('reads a CEP', function () {
    Http::fake(['*' => Http::response(['data' => [
        'outcome' => 'found', 'cep' => '01001000', 'cached' => true, 'state' => 'SP', 'city' => 'São Paulo',
        'neighborhood' => 'Sé', 'street' => 'Praça da Sé', 'ibge_city' => '3550308',
        'latitude' => null, 'longitude' => null, 'source' => 'correios',
    ]])]);

    $cep = HelpMeDev::cep('01001-000');

    expect($cep->found())->toBeTrue()->and($cep->city)->toBe('São Paulo')->and($cep->latitude)->toBeNull();
    Http::assertSent(fn (Request $request) => $request['cep'] === '01001-000');
});

it('reads a CNPJ with activities and partners', function () {
    Http::fake(['*' => Http::response(['data' => [
        'outcome' => 'found', 'cnpj' => '00000000000191', 'cached' => false, 'legal_name' => 'BANCO DO BRASIL SA',
        'trade_name' => null, 'status' => 'ATIVA', 'share_capital' => 120000000000.5,
        'main_activity' => ['code' => '6422100', 'description' => 'Bancos múltiplos'],
        'secondary_activities' => [['code' => '6499999', 'description' => 'Outras']],
        'address' => ['street' => 'SAUN', 'city' => 'BRASILIA', 'state' => 'DF', 'cep' => '70040912'],
        'simples' => false, 'mei' => false,
        'partners' => [['name' => 'FULANO', 'role' => 'Diretor', 'since' => '2020-01-01', 'age_range' => '41 a 50']],
    ]])]);

    $cnpj = HelpMeDev::cnpj('00.000.000/0001-91');

    expect($cnpj->found())->toBeTrue()
        ->and($cnpj->shareCapital)->toBe(120000000000.5)
        ->and($cnpj->mainActivity->code)->toBe('6422100')
        ->and($cnpj->secondaryActivities)->toHaveCount(1)
        ->and($cnpj->address->state)->toBe('DF')
        ->and($cnpj->simples)->toBeFalse()
        ->and($cnpj->partners[0]->ageRange)->toBe('41 a 50');
});

it('inspects a URL with hops and TLS', function () {
    Http::fake(['*' => Http::response(['data' => [
        'url' => 'http://example.com', 'final_url' => 'https://example.com/', 'duration_ms' => 120, 'too_many_redirects' => false,
        'hops' => [
            ['url' => 'http://example.com', 'status' => 301, 'status_text' => 'Moved Permanently', 'protocol' => 'HTTP/1.1',
                'duration_ms' => 30, 'headers' => ['location' => 'https://example.com/'], 'location' => 'https://example.com/', 'error' => null, 'tls' => null],
            ['url' => 'https://example.com/', 'status' => null, 'duration_ms' => 90, 'headers' => [], 'error' => 'timeout',
                'tls' => [
                    'version' => 'TLS 1.3', 'cipher_suite' => 'TLS_AES_128_GCM_SHA256', 'trusted' => true, 'verify_error' => null,
                    'subject' => 'example.com', 'issuer' => 'R3', 'not_before' => '2026-10-01T00:00:00Z', 'not_after' => '2027-01-01T00:00:00Z',
                    'days_left' => 31, 'dns_names' => ['example.com'], 'key_type' => 'ECDSA P-256',
                    'signature_algorithm' => 'SHA256-RSA', 'serial' => 'ab', 'sha256' => 'cd', 'chain_length' => 2,
                ]],
        ],
    ]])]);

    $inspection = HelpMeDev::inspectUrl('example.com');

    expect($inspection->hops)->toHaveCount(2)
        ->and($inspection->hops[0]->header('Location'))->toBe('https://example.com/')
        ->and($inspection->lastHop()->error)->toBe(HopError::Timeout)
        ->and($inspection->lastHop()->tls->daysLeft)->toBe(31)
        ->and($inspection->lastHop()->tls->notAfter->format('Y'))->toBe('2027');
});

it('throws a validation exception with the field messages', function () {
    Http::fake(['*' => Http::response([
        'message' => 'Hostname inválido.', 'code' => 'validation_failed', 'request_id' => 'req-1',
        'errors' => ['hostname' => ['Hostname inválido.']],
    ], 422)]);

    try {
        HelpMeDev::domainRdap('localhost');
        $this->fail('Expected an exception.');
    } catch (ValidationFailedException $exception) {
        expect($exception->errors)->toBe(['hostname' => ['Hostname inválido.']])
            ->and($exception->requestId)->toBe('req-1')
            ->and($exception->status)->toBe(422)
            ->and($exception->apiCode)->toBe(ApiErrorCode::ValidationFailed);
    }
});

it('throws a rate limit exception with the delay to wait', function () {
    Http::fake(['*' => Http::response(
        ['message' => 'Too many requests.', 'code' => 'rate_limited', 'request_id' => null],
        429,
        ['Retry-After' => '17'],
    )]);

    expect(fn () => HelpMeDev::reverseDns('1.1.1.1'))
        ->toThrow(fn (RateLimitedException $exception) => expect($exception->retryAfterSeconds)->toBe(17));
});

it('throws on other API errors', function () {
    Http::fake(['*' => Http::response(['message' => 'DNS service down.', 'code' => 'service_unavailable', 'request_id' => 'r'], 503)]);

    try {
        HelpMeDev::inspectUrl('example.com');
        $this->fail('Expected an exception.');
    } catch (HelpMeDevException $exception) {
        expect($exception)->not->toBeInstanceOf(ValidationFailedException::class)
            ->and($exception->apiCode)->toBe(ApiErrorCode::ServiceUnavailable)
            ->and($exception->status)->toBe(503);
    }
});

it('throws on an unexpected body', function () {
    Http::fake(['*' => Http::response('<html>proxy</html>', 200)]);

    expect(fn () => HelpMeDev::inspectUrl('example.com'))->toThrow(HelpMeDevException::class, 'unexpected body');
});

it('wraps connection failures', function () {
    Http::fake(fn () => throw new ConnectionException('timed out'));

    expect(fn () => HelpMeDev::cep('01001000'))->toThrow(HelpMeDevException::class, 'could not be reached');
});

it('asks for the base URL when it is not configured', function () {
    config(['helpmedev.base_url' => null]);
    app()->forgetInstance(HelpMeDev\Laravel\Network\HelpMeDevClient::class);

    expect(fn () => HelpMeDev::cep('01001000'))->toThrow(HelpMeDevException::class, 'HELPMEDEV_API_URL');
});

it('checks TLS with the chain, trust and protocol support', function () {
    Http::fake(['*' => Http::response(['data' => [
        'host' => 'example.com', 'port' => 443, 'duration_ms' => 150, 'error' => null,
        'session' => ['version' => 'TLS 1.3', 'cipher_suite' => 'TLS_AES_128_GCM_SHA256', 'alpn' => 'h2', 'ocsp_stapled' => false],
        'trust' => ['trusted' => true, 'hostname_matches' => true, 'verify_error' => null],
        'chain' => [['subject' => 'CN=example.com', 'issuer' => 'CN=R11', 'not_before' => '2026-10-01T00:00:00Z', 'not_after' => '2027-01-01T00:00:00Z',
            'days_left' => 31, 'dns_names' => ['example.com'], 'ip_addresses' => [], 'key_type' => 'ECDSA P-256', 'signature_algorithm' => 'ECDSA-SHA384',
            'serial' => 'AB', 'sha256' => 'cd', 'is_ca' => false, 'pem' => "-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----\n"]],
        'protocols' => [['name' => 'TLS 1.2', 'supported' => true], ['name' => 'TLS 1.3', 'supported' => true], ['name' => 'TLS 1.0', 'supported' => false]],
    ]])]);

    $check = HelpMeDev::tlsCheck('example.com', 443);

    expect($check->session->version)->toBe('TLS 1.3')
        ->and($check->trust->trusted)->toBeTrue()
        ->and($check->chain[0]->daysLeft)->toBe(31)
        ->and($check->chain[0]->notAfter->format('Y'))->toBe('2027')
        ->and($check->accepts('TLS 1.3'))->toBeTrue()
        ->and($check->accepts('TLS 1.0'))->toBeFalse()
        ->and($check->accepts('SSL 3.0'))->toBeFalse()
        ->and($check->pem())->toBe("-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----\n");

    Http::assertSent(fn ($request) => str_ends_with($request->url(), '/tools/tls/check') && $request['hostname'] === 'example.com' && $request['port'] === 443);
});

it('omits the port when none is given and reports a failed handshake', function () {
    Http::fake(['*' => Http::response(['data' => ['host' => 'example.com', 'port' => 443, 'duration_ms' => 5, 'error' => 'timeout', 'chain' => [], 'protocols' => []]])]);

    $check = HelpMeDev::tlsCheck('example.com');

    expect($check->error)->toBe('timeout')->and($check->session)->toBeNull()->and($check->chain)->toBe([]);

    Http::assertSent(fn ($request) => !array_key_exists('port', $request->data()));
});

it('reads the public files of a site', function () {
    Http::fake(['*' => Http::response(['data' => [
        'origin' => 'https://example.com', 'duration_ms' => 200,
        'files' => [
            ['name' => 'robots', 'path' => '/robots.txt', 'final_url' => 'https://example.com/robots.txt', 'status' => 200, 'content_type' => 'text/plain', 'bytes' => 14, 'truncated' => false, 'body' => "User-agent: *\n", 'duration_ms' => 40],
            ['name' => 'sitemap', 'path' => '/sitemap.xml', 'status' => 404, 'bytes' => 0, 'truncated' => false, 'duration_ms' => 30],
        ],
    ]])]);

    $site = HelpMeDev::siteFiles('example.com/page');

    expect($site->origin)->toBe('https://example.com')
        ->and($site->file('robots')->found())->toBeTrue()
        ->and($site->file('robots')->body)->toBe("User-agent: *\n")
        ->and($site->file('sitemap')->found())->toBeFalse()
        ->and($site->file('llms'))->toBeNull();
});
