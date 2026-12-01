<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Rules;

use HelpMeDev\Laravel\Documents\VoterId as VoterIdDocument;

/** Passes when the value is a valid voter ID, with or without punctuation. */
final class VoterId extends DocumentRule
{
    protected function passes(string $value): bool
    {
        return VoterIdDocument::isValid($value);
    }

    protected function messageKey(): string
    {
        return 'helpmedev::validation.voter_id';
    }
}
