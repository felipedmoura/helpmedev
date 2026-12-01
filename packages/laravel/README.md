# helpmedev/laravel

[HelpMeDev](../../README.md)'s Brazilian document logic as a Laravel package: validation rules, generators and
formatters in plain PHP. No Node, no network, no database. It follows the same algorithms as the website and
[`@helpmedev/core`](../core/README.md), so a number is valid here exactly when it is valid there
([ADR 0029](../../docs/adr/0029-native-laravel-package.md)).

Requires PHP 8.2+ and Laravel 11, 12 or 13.

```bash
composer require helpmedev/laravel
```

## Validation rules

```php
use HelpMeDev\Laravel\Rules\{Cep, Cnh, Cnpj, Cpf, Pis, Renavam, VoterId};

$request->validate([
    'cpf'  => ['required', new Cpf],
    'cnpj' => ['required', new Cnpj],   // numeric or alphanumeric (valid since July 2026)
    'cep'  => ['required', new Cep],
]);
```

Values may carry punctuation (`529.982.247-25` and `52998224725` both pass). Messages are translated to English,
Portuguese, Spanish and French by request locale. To change them, run
`php artisan vendor:publish --tag=helpmedev-lang`.

| Rule | Checks |
|---|---|
| `Cpf` | 11 digits, two check digits, rejects repeated digits |
| `Cnpj` | 14 characters (digits or letters), two check digits |
| `Pis` | PIS/PASEP/NIS, 11 digits, one check digit |
| `Cnh` | driver's license number, two check digits |
| `Renavam` | vehicle registry, 11 digits (the legacy 9-digit form is accepted) |
| `Cep` | 8 digits inside the range of a Brazilian state (there is no check digit) |
| `VoterId` | 12 digits, state code and two check digits |

Validators check format and check digits, **not existence**: a valid CPF may belong to nobody.

## Documents: validate, format and generate

Every document class is static and has `isValid()`; most have `format()` and `generate()`.

```php
use HelpMeDev\Laravel\Documents\{Cep, Cnpj, Cpf, DocumentMask};

Cpf::isValid('529.982.247-25');                    // true
Cpf::format('52998224725');                        // '529.982.247-25'
Cpf::generate(formatted: true, uf: 'SP');          // e.g. '123.456.789-09', ninth digit of São Paulo
Cnpj::generate(alphanumeric: true);                // e.g. '12ABC34501DE35'
Cep::uf('01310-100');                              // 'SP'
DocumentMask::format('11222333000181');            // '11.222.333/0001-81'
DocumentMask::strip('529.982.247-25');             // '52998224725'
```

Generated numbers are valid but synthetic: **use them for tests and fixtures only**. They come from `random_int()`.

## Develop

```bash
cd packages/laravel
composer install
composer test
```

## Roadmap

Client for the network tools (DNS, RDAP, HTTP inspector, CEP and CNPJ lookups) over the public REST API, then more
local tools ported with the same rule: no new runtime dependency.
