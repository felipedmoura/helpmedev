<?php

declare(strict_types=1);

use HelpMeDev\Laravel\Documents\Cns;
use HelpMeDev\Laravel\Documents\NfeAccessKey;

it('generates access keys that validate and expose their parts', function () {
    $key = NfeAccessKey::generate('RJ', '65');
    $info = NfeAccessKey::parse($key);

    expect($key)->toHaveLength(44)
        ->and($info->uf)->toBe('RJ')
        ->and($info->model)->toBe('65')
        ->and($info->cnpjValid)->toBeTrue()
        ->and($info->emission)->toBe('1')
        ->and((string) NfeAccessKey::checkDigit(substr($key, 0, 43)))->toBe($key[43]);
});

it('rejects a wrong check digit, length, state or month', function () {
    $key = NfeAccessKey::generate();
    $broken = substr($key, 0, 43).(((int) $key[43] + 1) % 10);

    expect(NfeAccessKey::isValid($broken))->toBeFalse()
        ->and(NfeAccessKey::isValid('123'))->toBeFalse();

    $badMonth = substr($key, 0, 4).'13'.substr($key, 6, 37);
    $badUf = '99'.substr($key, 2, 41);

    expect(NfeAccessKey::isValid($badMonth.NfeAccessKey::checkDigit($badMonth)))->toBeFalse()
        ->and(NfeAccessKey::isValid($badUf.NfeAccessKey::checkDigit($badUf)))->toBeFalse();
});

it('accepts keys with punctuation and the national environment code', function () {
    $base = '91'.substr(NfeAccessKey::generate(), 2, 41);
    $key = $base.NfeAccessKey::checkDigit($base);

    expect(NfeAccessKey::parse(chunk_split($key, 4, ' '))->uf)->toBe('AN');
});

it('validates generated definitive and provisional CNS numbers', function () {
    for ($run = 0; $run < 30; $run++) {
        expect(Cns::isValid(Cns::generate(true)))->toBeTrue()
            ->and(Cns::isValid(Cns::generate(false)))->toBeTrue();
    }
});

it('rejects wrong CNS lengths, prefixes and check digits', function () {
    $cns = Cns::generate();

    expect(Cns::isValid(substr($cns, 0, 14)))->toBeFalse()
        ->and(Cns::isValid('3'.substr($cns, 1)))->toBeFalse()
        ->and(Cns::isValid(substr($cns, 0, 14).(((int) $cns[14] + 1) % 10)))->toBeFalse();
});
