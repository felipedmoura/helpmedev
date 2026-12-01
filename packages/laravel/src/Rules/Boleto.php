<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use HelpMeDev\Laravel\Payments\Boleto as BoletoParser;

/** Passes when the value is a valid boleto typeable line (bank, 47 digits, or utility, 48), with or without punctuation. */
final class Boleto extends DocumentRule
{
    protected function passes(string $value): bool
    {
        return BoletoParser::isValid($value);
    }

    protected function messageKey(): string
    {
        return 'helpmedev::validation.boleto';
    }
}
