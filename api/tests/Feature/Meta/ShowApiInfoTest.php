<?php

it('describes the API', function () {
    $this->getJson('/api/v1')
        ->assertOk()
        ->assertExactJson([
            'data' => [
                'name' => config('app.name'),
                'version' => config('helpmedev.version'),
                'api_version' => 'v1',
                'locale' => 'en',
                'locales' => ['en', 'pt', 'es', 'fr'],
                'documentation_url' => null,
            ],
        ]);
});

it('resolves the locale from Accept-Language', function (string $header, string $locale) {
    $this->getJson('/api/v1', ['Accept-Language' => $header])
        ->assertOk()
        ->assertHeader('Content-Language', $locale)
        ->assertJsonPath('data.locale', $locale);
})->with([
    'regional variant' => ['pt-BR,pt;q=0.9', 'pt'],
    'weighted list' => ['de-DE, fr;q=0.8, es;q=0.5', 'fr'],
    'unsupported' => ['ja-JP', 'en'],
]);

it('keeps liveness independent from the API stack', function () {
    $this->get('/up')->assertOk();
});
