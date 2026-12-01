<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use HelpMeDev\Laravel\Documents\Cep as CepDocument;

/** Passes when the value is a valid CEP, with or without punctuation. */
final class Cep extends DocumentRule
{
    protected function passes(string $value): bool
    {
        return CepDocument::isValid($value);
    }

    protected function messageKey(): string
    {
        return 'helpmedev::validation.cep';
    }
}
