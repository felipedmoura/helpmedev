<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use HelpMeDev\Laravel\Cards\CreditCard as CreditCardParser;

/** Passes when the value is a credit card number that passes Luhn and the length of its brand. */
final class CreditCard extends DocumentRule
{
    protected function passes(string $value): bool
    {
        return CreditCardParser::isValid($value);
    }

    protected function messageKey(): string
    {
        return 'helpmedev::validation.credit_card';
    }
}
