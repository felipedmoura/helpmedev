<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use HelpMeDev\Laravel\Documents\Cnpj as CnpjDocument;

/** Passes when the value is a valid CNPJ, with or without punctuation. */
final class Cnpj extends DocumentRule
{
    protected function passes(string $value): bool
    {
        return CnpjDocument::isValid($value);
    }

    protected function messageKey(): string
    {
        return 'helpmedev::validation.cnpj';
    }
}
