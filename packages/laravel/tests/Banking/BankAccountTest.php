<?php

declare(strict_types=1);

use HelpMeDev\Laravel\Banking\Bank;
use HelpMeDev\Laravel\Banking\BankAccount;
use HelpMeDev\Laravel\Rules\BankAccount as BankAccountRule;
use Illuminate\Support\Facades\Validator;

it('generates accounts that the bank algorithm validates', function (Bank $bank) {
    for ($run = 0; $run < 100; $run++) {
        $account = BankAccount::generate($bank);

        expect(BankAccount::isValid($bank, $account->format()))->toBeTrue($account->format());
    }
})->with(Bank::cases());

it('rejects a wrong check digit, malformed input and a missing account digit', function () {
    $account = BankAccount::generate(Bank::Itau);
    $wrong = ($account->accountDigit + 1) % 10;

    expect(BankAccount::isValid(Bank::Itau, "{$account->agency} / {$account->account}-{$wrong}"))->toBeFalse()
        ->and(BankAccount::isValid(Bank::Itau, "{$account->agency} / {$account->account}"))->toBeFalse()
        ->and(BankAccount::isValid(Bank::Itau, 'abc'))->toBeFalse()
        ->and(BankAccount::isValid(Bank::Itau, '12 / 34-5'))->toBeFalse();
});

it('checks the agency digit only when given and when the bank has one', function () {
    $account = BankAccount::generate(Bank::Bradesco);

    expect(BankAccount::isValid(Bank::Bradesco, "{$account->agency} {$account->account}-{$account->accountDigit}"))->toBeTrue()
        ->and(BankAccount::isValid(Bank::Bradesco, "{$account->agency}-Z {$account->account}-{$account->accountDigit}"))->toBeFalse();

    $itau = BankAccount::generate(Bank::Itau);

    expect(BankAccount::isValid(Bank::Itau, "{$itau->agency}-9 / {$itau->account}-{$itau->accountDigit}"))->toBeTrue();
});

it('validates through the form rule', function () {
    $account = BankAccount::generate(Bank::BancoDoBrasil);
    $rule = new BankAccountRule(Bank::BancoDoBrasil);

    expect(Validator::make(['a' => $account->format()], ['a' => [$rule]])->passes())->toBeTrue()
        ->and(Validator::make(['a' => '1111 / 22222222-1'], ['a' => [$rule]])->errors()->first('a'))->toBe('The a must be a valid bank account.');
});
