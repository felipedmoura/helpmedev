<?php

use App\Http\Middleware\AssignRequestId;

it('renders unknown routes with the error envelope', function () {
    $this->getJson('/api/v1/nope')
        ->assertNotFound()
        ->assertExactJsonStructure(['message', 'code', 'request_id'])
        ->assertJsonPath('code', 'not_found');
});

it('renders wrong methods with the error envelope', function () {
    $this->getJson('/api/v1/tools/dns/lookup')
        ->assertMethodNotAllowed()
        ->assertJsonPath('code', 'method_not_allowed');
});

it('localizes error messages', function () {
    $this->getJson('/api/v1/nope', ['Accept-Language' => 'es'])
        ->assertJsonPath('message', 'No se encontró el recurso solicitado.');
});

it('reuses a safe incoming request id', function () {
    $this->getJson('/api/v1', [AssignRequestId::HEADER => 'edge-1234abcd'])
        ->assertHeader(AssignRequestId::HEADER, 'edge-1234abcd');
});

it('replaces an unsafe incoming request id', function () {
    $response = $this->getJson('/api/v1', [AssignRequestId::HEADER => "bad id\n injected"]);

    expect($response->headers->get(AssignRequestId::HEADER))
        ->not->toBe("bad id\n injected")
        ->toMatch('/^[0-9a-f-]{36}$/');
});

it('includes the request id in error bodies', function () {
    $this->getJson('/api/v1/nope', [AssignRequestId::HEADER => 'trace-abcdef12'])
        ->assertJsonPath('request_id', 'trace-abcdef12');
});

it('answers CORS preflight only for allowed origins', function () {
    config(['cors.allowed_origins' => ['https://helpmedev.test']]);

    $this->options('/api/v1', [], [
        'Origin' => 'https://helpmedev.test',
        'Access-Control-Request-Method' => 'GET',
    ])->assertHeader('Access-Control-Allow-Origin', 'https://helpmedev.test');

    $this->options('/api/v1', [], [
        'Origin' => 'https://evil.test',
        'Access-Control-Request-Method' => 'GET',
    ])->assertHeaderMissing('Access-Control-Allow-Credentials');

    expect($this->options('/api/v1', [], [
        'Origin' => 'https://evil.test',
        'Access-Control-Request-Method' => 'GET',
    ])->headers->get('Access-Control-Allow-Origin'))->not->toBe('https://evil.test');
});
