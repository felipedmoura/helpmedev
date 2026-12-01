<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use HelpMeDev\Laravel\Documents\NfeAccessKey as NfeAccessKeyDocument;

/** Passes when the value is a valid 44-character NF-e, NFC-e or CT-e access key. */
final class NfeAccessKey extends DocumentRule
{
    protected function passes(string $value): bool
    {
        return NfeAccessKeyDocument::isValid($value);
    }

    protected function messageKey(): string
    {
        return 'helpmedev::validation.nfe_access_key';
    }
}
