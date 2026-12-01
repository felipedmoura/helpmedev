<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use HelpMeDev\Laravel\Documents\Cns as CnsDocument;

/** Passes when the value is a valid CNS (SUS card) number. */
final class Cns extends DocumentRule
{
    protected function passes(string $value): bool
    {
        return CnsDocument::isValid($value);
    }

    protected function messageKey(): string
    {
        return 'helpmedev::validation.cns';
    }
}
