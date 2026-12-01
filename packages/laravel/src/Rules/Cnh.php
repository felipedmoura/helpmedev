<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use HelpMeDev\Laravel\Documents\Cnh as CnhDocument;

/** Passes when the value is a valid CNH, with or without punctuation. */
final class Cnh extends DocumentRule
{
    protected function passes(string $value): bool
    {
        return CnhDocument::isValid($value);
    }

    protected function messageKey(): string
    {
        return 'helpmedev::validation.cnh';
    }
}
