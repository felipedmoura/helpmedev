<?php

use App\Events\Br\CepLookupPerformed;
use App\Events\Br\CnpjLookupPerformed;
use App\Rules\Cnpj;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;

const CEP_URI = '/api/v1/tools/br/cep';
const CNPJ_URI = '/api/v1/tools/br/cnpj';

/**
 * @return array<string, mixed>
 */
function netkitCepPayload(): array
{
    return [
        'cep' => '01001000', 'state' => 'SP', 'city' => 'São Paulo', 'neighborhood' => 'Sé', 'street' => 'Praça da Sé',
        'ibge_city' => '3550308', 'latitude' => '-23.5475', 'longitude' => '-46.63611', 'source' => 'open-cep',
    ];
}

/**
 * @return array<string, mixed>
 */
function netkitCnpjPayload(): array
{
    return [
        'cnpj' => '00000000000191',
        'legal_name' => 'BANCO DO BRASIL SA',
        'trade_name' => 'DIRECAO GERAL',
        'status' => 'ATIVA',
        'status_date' => '2005-11-03',
        'status_reason' => 'SEM MOTIVO',
        'opened_on' => '1966-08-01',
        'branch' => 'MATRIZ',
        'legal_nature' => 'Sociedade de Economia Mista',
        'size' => 'DEMAIS',
        'share_capital' => 120000000000,
        'main_activity' => ['code' => '6422100', 'description' => 'Bancos múltiplos, com carteira comercial'],
        'secondary_activities' => [['code' => '6499999', 'description' => 'Outras atividades'], 'junk'],
        'address' => ['street' => 'QUADRA SAUN', 'number' => 'S/N', 'district' => 'ASA NORTE', 'city' => 'BRASILIA', 'state' => 'DF', 'cep' => '70040912'],
        'phone' => '6134939002',
        'email' => 'secex@bb.com.br',
        'simples' => false,
        'mei' => null,
        'partners' => [['name' => 'FULANO DE TAL', 'role' => 'Diretor', 'since' => '2023-05-17', 'age_range' => 'Entre 41 a 50 anos']],
    ];
}

function fakeBr(string $path, mixed $payload, int $status = 200): void
{
    Http::preventStrayRequests();
    Http::fake(["netkit.test/v1/br/{$path}" => Http::response($payload, $status)]);
}

it('looks up a CEP, normalizing the input', function () {
    fakeBr('cep', netkitCepPayload());

    $this->postJson(CEP_URI, ['cep' => ' 01001-000 '])
        ->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertExactJson(['data' => ['outcome' => 'found', 'cached' => false, ...netkitCepPayload()]]);

    Http::assertSent(fn (Request $request) => $request->url() === 'http://netkit.test/v1/br/cep' && $request['cep'] === '01001000');
});

it('looks up a CNPJ with activities, address and partners', function () {
    fakeBr('cnpj', netkitCnpjPayload());

    $this->postJson(CNPJ_URI, ['cnpj' => '00.000.000/0001-91'])
        ->assertOk()
        ->assertJsonPath('data.outcome', 'found')
        ->assertJsonPath('data.legal_name', 'BANCO DO BRASIL SA')
        ->assertJsonPath('data.share_capital', 120000000000)
        ->assertJsonPath('data.main_activity.code', '6422100')
        ->assertJsonPath('data.secondary_activities', [['code' => '6499999', 'description' => 'Outras atividades']])
        ->assertJsonPath('data.address.city', 'BRASILIA')
        ->assertJsonPath('data.address.complement', null)
        ->assertJsonPath('data.simples', false)
        ->assertJsonPath('data.mei', null)
        ->assertJsonPath('data.partners.0.name', 'FULANO DE TAL');

    Http::assertSent(fn (Request $request) => $request['cnpj'] === '00000000000191');
});

it('reports unknown numbers as an ordinary outcome', function (string $uri, string $path, array $body, string $field) {
    fakeBr($path, ['error' => ['code' => 'not_found', 'message' => 'x']], 404);

    $this->postJson($uri, $body)->assertOk()->assertJsonPath('data.outcome', 'not_found')->assertJsonPath("data.{$field}", array_values($body)[0]);
})->with([
    'cep' => [CEP_URI, 'cep', ['cep' => '99999999'], 'cep'],
    'cnpj' => [CNPJ_URI, 'cnpj', ['cnpj' => '11222333000181'], 'cnpj'],
]);

it('caches answers and dispatches audit events without the number', function () {
    Event::fake([CepLookupPerformed::class, CnpjLookupPerformed::class]);
    Http::preventStrayRequests();
    Http::fake([
        'netkit.test/v1/br/cep' => Http::response(netkitCepPayload()),
        'netkit.test/v1/br/cnpj' => Http::response(netkitCnpjPayload()),
    ]);

    $this->postJson(CEP_URI, ['cep' => '01001000'])->assertJsonPath('data.cached', false);
    $this->postJson(CEP_URI, ['cep' => '01001-000'])->assertJsonPath('data.cached', true);
    $this->postJson(CNPJ_URI, ['cnpj' => '00000000000191'])->assertJsonPath('data.cached', false);
    $this->postJson(CNPJ_URI, ['cnpj' => '00000000000191'])->assertJsonPath('data.cached', true);

    Http::assertSentCount(2);
    Event::assertDispatched(CepLookupPerformed::class, fn (CepLookupPerformed $event) => !in_array('01001000', get_object_vars($event), true));
    Event::assertDispatched(CnpjLookupPerformed::class, 2);
});

it('validates before calling netkit', function (string $uri, array $body, string $field) {
    fakeBr('cep', netkitCepPayload());

    $this->postJson($uri, $body)->assertUnprocessable()->assertJsonValidationErrors($field);

    Http::assertNothingSent();
})->with([
    'short cep' => [CEP_URI, ['cep' => '0100100'], 'cep'],
    'letters in cep' => [CEP_URI, ['cep' => '0100A000'], 'cep'],
    'bad check digit' => [CNPJ_URI, ['cnpj' => '11.222.333/0001-82'], 'cnpj'],
    'repeated digits' => [CNPJ_URI, ['cnpj' => '11111111111111'], 'cnpj'],
    'missing' => [CNPJ_URI, [], 'cnpj'],
]);

it('accepts alphanumeric CNPJs', function () {
    expect(Cnpj::passes('12ABC34501DE35'))->toBeTrue()
        ->and(Cnpj::passes('12ABC34501DE36'))->toBeFalse()
        ->and(Cnpj::normalize('12.abc.345/01de-35'))->toBe('12ABC34501DE35');
});

it('answers 503 when BrasilAPI is down or netkit breaks its contract', function (mixed $body, int $status) {
    fakeBr('cnpj', $body, $status);

    $this->postJson(CNPJ_URI, ['cnpj' => '00000000000191'])->assertServiceUnavailable()->assertJsonPath('code', 'service_unavailable');
})->with([
    'upstream down' => [['error' => ['code' => 'upstream_unavailable']], 502],
    'server error' => [['error' => ['code' => 'internal_error']], 500],
    'unknown error code' => [['error' => ['code' => 'weird']], 404],
    'malformed' => [['cnpj' => '00000000000191'], 200],
]);

it('does not cache a payload that breaks the contract', function () {
    fakeBr('cep', ['cep' => '01001000'], 200);

    $this->postJson(CEP_URI, ['cep' => '01001000'])->assertServiceUnavailable();
    $this->postJson(CEP_URI, ['cep' => '01001000'])->assertServiceUnavailable();

    Http::assertSentCount(2);
});

it('rate limits lookups per client', function () {
    fakeBr('cep', ['error' => ['code' => 'not_found']], 404);

    for ($i = 0; $i < (int) config('helpmedev.rate_limits.br_lookup'); $i++) {
        $this->postJson(CEP_URI, ['cep' => sprintf('0100%04d', $i)])->assertOk();
    }

    $this->postJson(CEP_URI, ['cep' => '02002000'])->assertTooManyRequests();
});
