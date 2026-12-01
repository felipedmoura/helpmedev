<?php

declare(strict_types=1);

use HelpMeDev\Laravel\Documents\Cep;
use HelpMeDev\Laravel\Documents\Cnh;
use HelpMeDev\Laravel\Documents\Cnpj;
use HelpMeDev\Laravel\Documents\Cpf;
use HelpMeDev\Laravel\Documents\DocumentMask;
use HelpMeDev\Laravel\Documents\Pis;
use HelpMeDev\Laravel\Documents\Renavam;
use HelpMeDev\Laravel\Documents\VoterId;

// The known numbers below are the ones the web UI's documents.test.ts asserts, so both sides agree.

it('validates known CPFs', function () {
    expect(Cpf::isValid('529.982.247-25'))->toBeTrue()
        ->and(Cpf::isValid('52998224726'))->toBeFalse()
        ->and(Cpf::isValid('111.111.111-11'))->toBeFalse()
        ->and(Cpf::isValid('123'))->toBeFalse();
});

it('generates valid CPFs, optionally for a state', function () {
    for ($run = 0; $run < 50; $run++) {
        expect(Cpf::isValid(Cpf::generate()))->toBeTrue();
    }

    expect(Cpf::generate(uf: 'sp')[8])->toBe('8')
        ->and(Cpf::generate(formatted: true))->toMatch('/^\d{3}\.\d{3}\.\d{3}-\d{2}$/');
});

it('validates numeric and alphanumeric CNPJs', function () {
    expect(Cnpj::isValid('11.222.333/0001-81'))->toBeTrue()
        ->and(Cnpj::isValid('11.222.333/0001-82'))->toBeFalse()
        ->and(Cnpj::isValid('00000000000000'))->toBeFalse()
        ->and(Cnpj::isValid('12.ABC.345/01DE-35'))->toBeTrue();
});

it('generates valid CNPJs', function () {
    for ($run = 0; $run < 50; $run++) {
        expect(Cnpj::isValid(Cnpj::generate()))->toBeTrue()
            ->and(Cnpj::isValid(Cnpj::generate(formatted: true, alphanumeric: true)))->toBeTrue();
    }
});

it('validates known CNH and voter ID numbers', function () {
    expect(Cnh::isValid('02650306461'))->toBeTrue()
        ->and(Cnh::isValid('02650306462'))->toBeFalse()
        ->and(VoterId::isValid('106644440302'))->toBeTrue()
        ->and(VoterId::isValid('106644440303'))->toBeFalse();
});

it('generates numbers that pass their own validator', function (string $class) {
    for ($run = 0; $run < 50; $run++) {
        $value = $class::generate();

        expect($class::isValid($value))->toBeTrue($value);
    }
})->with([Pis::class, Renavam::class, Cnh::class, VoterId::class, Cep::class]);

it('rejects wrong lengths and corrupted check digits', function () {
    $pis = Pis::generate();
    $broken = substr($pis, 0, 10).((int) $pis[10] + 1) % 10;

    expect(Pis::isValid($broken))->toBeFalse()
        ->and(Pis::isValid('123'))->toBeFalse()
        ->and(Renavam::isValid('1234'))->toBeFalse();
});

it('accepts the legacy 9-digit RENAVAM', function () {
    $renavam = Renavam::generate();

    expect(Renavam::isValid($renavam))->toBeTrue();
});

it('generates CEPs inside the requested state', function () {
    for ($run = 0; $run < 50; $run++) {
        expect(Cep::uf(Cep::generate(uf: 'SP')))->toBe('SP');
    }

    expect(Cep::generate(formatted: true))->toMatch('/^\d{5}-\d{3}$/')
        ->and(Cep::uf('01310-100'))->toBe('SP')
        ->and(Cep::uf('123'))->toBeNull();
});

it('formats and strips document masks', function () {
    expect(DocumentMask::format('52998224725'))->toBe('529.982.247-25')
        ->and(DocumentMask::format('11222333000181'))->toBe('11.222.333/0001-81')
        ->and(DocumentMask::format('01310100'))->toBe('01310-100')
        ->and(DocumentMask::format('12abc34501de35'))->toBe('12.ABC.345/01DE-35')
        ->and(DocumentMask::strip('529.982.247-25'))->toBe('52998224725')
        ->and(DocumentMask::strip('12.ABC.345/01DE-35'))->toBe('12ABC34501DE35')
        ->and(DocumentMask::format('hello'))->toBe('hello')
        ->and(DocumentMask::format('  '))->toBe('');
});
