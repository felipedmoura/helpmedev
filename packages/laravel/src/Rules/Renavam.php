<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use HelpMeDev\Laravel\Documents\Renavam as RenavamDocument;

/** Passes when the value is a valid RENAVAM, with or without punctuation. */
final class Renavam extends DocumentRule
{
    protected function passes(string $value): bool
    {
        return RenavamDocument::isValid($value);
    }

    protected function messageKey(): string
    {
        return 'helpmedev::validation.renavam';
    }
}
