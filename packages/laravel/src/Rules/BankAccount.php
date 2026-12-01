<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use HelpMeDev\Laravel\Banking\Bank;
use HelpMeDev\Laravel\Banking\BankAccount as BankAccountChecker;

/** Passes when the value is "agency[-dv] account-dv" with check digits that match the bank's algorithm. */
final class BankAccount extends DocumentRule
{
    public function __construct(private readonly Bank $bank) {}

    protected function passes(string $value): bool
    {
        return BankAccountChecker::isValid($this->bank, $value);
    }

    protected function messageKey(): string
    {
        return 'helpmedev::validation.bank_account';
    }
}
