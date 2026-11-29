<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Accepts fully qualified, publicly resolvable ASCII hostnames (IDNs in punycode).
 *
 * Rejects IP literals, single-label names and reserved/internal suffixes so the
 * DNS tool cannot be used to enumerate the internal network.
 */
final class PublicHostname implements ValidationRule
{
    /** Host labels, or service labels with one leading underscore (_dmarc, _domainkey) used by email authentication. */
    private const string LABEL = '(?:(?!-)[a-z0-9-]{1,63}(?<!-)|_[a-z0-9](?:[a-z0-9-]{0,60}[a-z0-9])?)';

    private const string TLD = '(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})';

    /**
     * @see https://www.rfc-editor.org/rfc/rfc6761 and RFC 8375 (home.arpa)
     */
    private const array RESERVED_SUFFIXES = [
        'localhost', 'local', 'localdomain', 'internal', 'intranet', 'lan', 'home', 'corp',
        'private', 'test', 'invalid', 'example', 'onion', 'arpa',
    ];

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (!is_string($value) || !self::passes($value)) {
            $fail('validation.public_hostname')->translate();
        }
    }

    public static function passes(string $hostname): bool
    {
        if (strlen($hostname) > 253) {
            return false;
        }
        if (preg_match('/^(?:'.self::LABEL.'\.)+'.self::TLD.'$/', $hostname) !== 1) {
            return false;
        }

        $tld = substr($hostname, (int) strrpos($hostname, '.') + 1);

        return !in_array($tld, self::RESERVED_SUFFIXES, true);
    }
}
