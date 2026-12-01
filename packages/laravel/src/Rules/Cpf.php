<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use HelpMeDev\Laravel\Documents\Cpf as CpfDocument;

/** Passes when the value is a valid CPF, with or without punctuation. */
final class Cpf extends DocumentRule
{
    protected function passes(string $value): bool
    {
        return CpfDocument::isValid($value);
    }

    protected function messageKey(): string
    {
        return 'helpmedev::validation.cpf';
    }
}
