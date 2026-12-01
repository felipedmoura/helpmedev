<?php

declare(strict_types=1);

use HelpMeDev\Laravel\Payments\Boleto;
use HelpMeDev\Laravel\Payments\BoletoKind;
use HelpMeDev\Laravel\Payments\Crc16;
use HelpMeDev\Laravel\Payments\InvalidPixException;
use HelpMeDev\Laravel\Payments\Pix;
use HelpMeDev\Laravel\Payments\PixError;
use HelpMeDev\Laravel\Payments\PixPayment;

// Expected values are the ones the web UI's payments.test.ts asserts.

it('computes the CRC16 used by the BR Code', function () {
    expect(Crc16::of('123456789'))->toBe('29B1');
});

it('builds a static Pix that parses back with a valid CRC', function () {
    $code = Pix::build(new PixPayment('fulano@example.com', 'José da Silva', 'São Paulo', '12,5', 'ABC123', 'Almoço'));
    $info = Pix::parse($code);

    expect($info)->not->toBeNull()
        ->and($info->crcValid)->toBeTrue()
        ->and($info->dynamic)->toBeFalse()
        ->and($info->key)->toBe('fulano@example.com')
        ->and($info->name)->toBe('JOSE DA SILVA')
        ->and($info->city)->toBe('SAO PAULO')
        ->and($info->amount)->toBe('12.50')
        ->and($info->txid)->toBe('ABC123')
        ->and($info->message)->toBe('ALMOCO')
        ->and($info->currency)->toBe('986');
});

it('uses *** as the txid and omits the amount when none is given', function () {
    $info = Pix::parse(Pix::build(new PixPayment('11999998888', 'A', 'B')));

    expect($info->txid)->toBe('***')->and($info->amount)->toBeNull();
});

it('detects tampering and malformed payloads', function () {
    $code = Pix::build(new PixPayment('11999998888', 'A', 'B'));

    expect(Pix::parse(str_replace('11999998888', '11999998889', $code))->crcValid)->toBeFalse()
        ->and(Pix::parse('not a code'))->toBeNull()
        ->and(Pix::parse('000201260'))->toBeNull();
});

it('reads a dynamic Pix', function () {
    $url = 'pix.example.com/qr/v2/abc123';
    $account = '0014br.gov.bcb.pix25'.strlen($url).$url;
    $body = '000201'.'26'.strlen($account).$account.'52040000'.'5303986'.'5802BR'.'5901A'.'6001B'.'6304';
    $info = Pix::parse($body.Crc16::of($body));

    expect($info->dynamic)->toBeTrue()
        ->and($info->url)->toBe('pix.example.com/qr/v2/abc123')
        ->and($info->key)->toBeNull()
        ->and($info->crcValid)->toBeTrue();
});

it('says which field is invalid', function (PixPayment $payment, PixError $error) {
    try {
        Pix::build($payment);
        $this->fail('Expected an exception.');
    } catch (InvalidPixException $exception) {
        expect($exception->error)->toBe($error);
    }
})->with([
    'key' => [new PixPayment('', 'A', 'B'), PixError::Key],
    'name' => [new PixPayment('k', '', 'B'), PixError::Name],
    'city' => [new PixPayment('k', 'A', ''), PixError::City],
    'amount' => [new PixPayment('k', 'A', 'B', '1.234'), PixError::Amount],
    'txid' => [new PixPayment('k', 'A', 'B', null, 'a b'), PixError::Txid],
    'size' => [new PixPayment(str_repeat('k', 77), 'A', 'B', null, null, str_repeat('m', 40)), PixError::Size],
]);

/** Independent implementation of the FEBRABAN rules, used to build fixtures (same as the web UI's test). */
function boletoMod10(string $digits): string
{
    $total = 0;

    foreach (array_reverse(str_split($digits)) as $index => $char) {
        $product = (int) $char * ($index % 2 === 0 ? 2 : 1);
        $total += intdiv($product, 10) + $product % 10;
    }

    return (string) ((10 - ($total % 10)) % 10);
}

function bankLine(string $bank, string $factor, string $cents, string $free25): string
{
    $body = "{$bank}9{$factor}{$cents}{$free25}";
    $weighted = 0;

    foreach (array_reverse(str_split($body)) as $index => $char) {
        $weighted += (int) $char * (($index % 8) + 2);
    }

    $general = 11 - ($weighted % 11);
    $dv = $general === 0 || $general >= 10 ? '1' : (string) $general;
    $barcode = substr($body, 0, 4).$dv.substr($body, 4);
    $f1 = substr($barcode, 0, 4).substr($barcode, 19, 5);
    $f2 = substr($barcode, 24, 10);
    $f3 = substr($barcode, 34, 10);

    return $f1.boletoMod10($f1).$f2.boletoMod10($f2).$f3.boletoMod10($f3).$dv.substr($barcode, 5, 14);
}

function utilityLine(string $segment, string $value11, string $free29): string
{
    $withoutDv = "8{$segment}6{$value11}{$free29}";
    $barcode = substr($withoutDv, 0, 3).boletoMod10($withoutDv).substr($withoutDv, 3);
    $blocks = array_map(fn (int $start): string => substr($barcode, $start, 11), [0, 11, 22, 33]);

    return implode('', array_map(fn (string $block): string => $block.boletoMod10($block), $blocks));
}

it('validates a bank boleto and extracts bank, amount and due date', function () {
    $line = bankLine('341', '9500', '0000012345', '1234567890123456789012345');
    $info = Boleto::parse($line, new DateTimeImmutable('2026-11-28'));

    expect($info->kind)->toBe(BoletoKind::Bank)
        ->and($info->bank)->toBe('341')
        ->and($info->cents)->toBe(12345)
        ->and($info->barcode)->toHaveLength(44)
        ->and($info->dueDate)->toBeInstanceOf(DateTimeImmutable::class)
        ->and(Boleto::isValid(substr($line, 0, 5).'.'.substr($line, 5, 5).' '.substr($line, 10)))->toBeTrue();
});

it('validates a utility boleto and reads its value', function () {
    $line = utilityLine('2', '00000012345', '12345678901234567890123456789');
    $info = Boleto::parse($line);

    expect($info->kind)->toBe(BoletoKind::Utility)
        ->and($info->cents)->toBe(12345)
        ->and($info->dueDate)->toBeNull()
        ->and(Boleto::isValid(substr($line, 0, 11).(((int) $line[11] + 1) % 10).substr($line, 12)))->toBeFalse();
});

it('rejects a wrong check digit, length or characters', function () {
    $line = bankLine('341', '9500', '0000012345', '1234567890123456789012345');

    expect(Boleto::isValid(substr($line, 0, 9).(((int) $line[9] + 1) % 10).substr($line, 10)))->toBeFalse()
        ->and(Boleto::isValid('123'))->toBeFalse()
        ->and(Boleto::isValid('abc'))->toBeFalse();
});

it('picks the due-date cycle closest to the reference date', function () {
    $line = bankLine('341', '1000', '0000012345', '1234567890123456789012345');

    expect(Boleto::parse($line, new DateTimeImmutable('2025-03-01'))->dueDate->format('Y-m-d'))->toBe('2025-02-22')
        ->and(Boleto::parse(bankLine('341', '0000', '0000012345', '1234567890123456789012345'))->dueDate)->toBeNull();
});
