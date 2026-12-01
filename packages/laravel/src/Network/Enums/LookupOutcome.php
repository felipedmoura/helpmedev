<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Network\Enums;

/** Ordinary outcomes of the RDAP, CEP and CNPJ lookups. "Not found" is a result, not an error. */
enum LookupOutcome: string
{
    case Found = 'found';
    case NotFound = 'not_found';
    case NotRegistered = 'not_registered';
    case UnsupportedTld = 'unsupported_tld';
}
