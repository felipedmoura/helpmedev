<?php

declare(strict_types=1);

use HelpMeDev\Laravel\Rules\Boleto;
use HelpMeDev\Laravel\Rules\Cnpj;
use HelpMeDev\Laravel\Rules\Cpf;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Validator;

it('passes valid documents and fails invalid ones', function () {
    $validator = Validator::make(
        ['cpf' => '529.982.247-25', 'cnpj' => '11.222.333/0001-82'],
        ['cpf' => [new Cpf], 'cnpj' => [new Cnpj]],
    );

    expect($validator->fails())->toBeTrue()
        ->and($validator->errors()->keys())->toBe(['cnpj']);
});

it('fails on non-scalar input', function () {
    expect(Validator::make(['cpf' => ['x']], ['cpf' => [new Cpf]])->fails())->toBeTrue();
});

it('explains the failure in every supported locale', function (string $locale, string $expected) {
    App::setLocale($locale);

    $message = Validator::make(['cpf' => '123'], ['cpf' => [new Cpf]])->errors()->first('cpf');

    expect($message)->toBe($expected);
})->with([
    ['en', 'The cpf must be a valid CPF.'],
    ['pt', 'O campo cpf deve ser um CPF válido.'],
    ['es', 'El campo cpf debe ser un CPF válido.'],
    ['fr', 'Le champ cpf doit être un CPF valide.'],
]);

it('defines every translation key in all four locales', function () {
    $keys = array_keys(require __DIR__.'/../../lang/en/validation.php');

    foreach (['pt', 'es', 'fr'] as $locale) {
        expect(array_keys(require __DIR__."/../../lang/{$locale}/validation.php"))->toBe($keys);
    }
});

it('validates boleto lines and explains the failure', function () {
    $validator = Validator::make(['line' => '123'], ['line' => [new Boleto]]);

    expect($validator->fails())->toBeTrue()
        ->and($validator->errors()->first('line'))->toBe('The line must be a valid boleto line.');
});
