<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use HelpMeDev\Laravel\Documents\Pis as PisDocument;

/** Passes when the value is a valid PIS/PASEP, with or without punctuation. */
final class Pis extends DocumentRule
{
    protected function passes(string $value): bool
    {
        return PisDocument::isValid($value);
    }

    protected function messageKey(): string
    {
        return 'helpmedev::validation.pis';
    }
}
