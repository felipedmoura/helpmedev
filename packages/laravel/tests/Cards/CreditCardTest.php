<?php

declare(strict_types=1);

use HelpMeDev\Laravel\Cards\CardBrand;
use HelpMeDev\Laravel\Cards\CreditCard;

it('validates known numbers and detects brands', function () {
    expect(CreditCard::validate('4111 1111 1111 1111')->valid)->toBeTrue()
        ->and(CreditCard::validate('4111 1111 1111 1111')->brand)->toBe(CardBrand::Visa)
        ->and(CreditCard::validate('378282246310005')->brand)->toBe(CardBrand::Amex)
        ->and(CreditCard::isValid('378282246310005'))->toBeTrue()
        ->and(CreditCard::isValid('4111 1111 1111 1112'))->toBeFalse()
        ->and(CreditCard::detectBrand('5555555555554444'))->toBe(CardBrand::Mastercard)
        ->and(CreditCard::detectBrand('9999'))->toBeNull();
});

it('rejects the wrong length for a brand even when Luhn passes', function () {
    $short = '411111111111116';

    expect(CreditCard::luhn($short))->toBeTrue()
        ->and(CreditCard::validate($short)->lengthOk)->toBeFalse()
        ->and(CreditCard::isValid($short))->toBeFalse();
});

it('generates valid cards of every brand', function (CardBrand $brand) {
    for ($run = 0; $run < 20; $run++) {
        $card = CreditCard::generate($brand);

        expect(CreditCard::isValid($card->number))->toBeTrue($card->number)
            ->and($card->brand)->toBe($brand)
            ->and($card->expiry)->toMatch('/^\d{2}\/\d{2}$/')
            ->and($card->cvv)->toHaveLength($brand->cvvLength());
    }
})->with(CardBrand::cases());

it('formats card numbers', function () {
    expect(CreditCard::format('4111111111111111'))->toBe('4111 1111 1111 1111')
        ->and(CreditCard::format('378282246310005'))->toBe('3782 822463 10005');
});
