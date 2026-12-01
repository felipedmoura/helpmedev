<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Email;

use HelpMeDev\Laravel\Analysis\Finding;
use HelpMeDev\Laravel\Analysis\Level;

/**
 * SPF, DMARC and DKIM records read in plain language. Feed it the TXT values you resolved (for instance with
 * `HelpMeDev::dnsLookup()`): TXT of the domain for SPF, of `_dmarc.<domain>` for DMARC and of
 * `<selector>._domainkey.<domain>` for DKIM. Nothing here touches the network.
 */
final class EmailAuth
{
    /** Selectors worth trying when the real one is unknown. */
    public const COMMON_SELECTORS = ['default', 'google', 'selector1', 'selector2', 'k1', 's1'];

    /**
     * SPF (RFC 7208): finds the record, checks the final `all` and counts the mechanisms that cost a DNS lookup.
     *
     * @param list<string> $txts
     */
    public static function analyzeSpf(array $txts): EmailAnalysis
    {
        $records = array_values(array_filter(array_map(self::clean(...), $txts), fn (string $value): bool => preg_match('/^v=spf1(\s|$)/i', $value) === 1));

        if ($records === []) {
            return new EmailAnalysis(null, [new Finding('spf_missing', Level::Fail)]);
        }

        if (count($records) > 1) {
            return new EmailAnalysis($records[0], [new Finding('spf_multiple', Level::Fail, ['n' => count($records)])]);
        }

        $record = $records[0];
        $terms = array_slice(preg_split('/\s+/', $record) ?: [], 1);
        $findings = [];
        $all = null;

        foreach ($terms as $term) {
            if (preg_match('/^[+\-~?]?all$/i', $term) === 1) {
                $all = $term;
                break;
            }
        }

        $redirect = array_filter($terms, fn (string $term): bool => preg_match('/^redirect=/i', $term) === 1) !== [];

        if ($all !== null) {
            $qualifier = preg_match('/^[+\-~?]/', $all) === 1 ? $all[0] : '+';

            $findings[] = match ($qualifier) {
                '-' => new Finding('spf_strict', Level::Ok),
                '~' => new Finding('spf_softfail', Level::Info),
                default => new Finding('spf_permissive', Level::Fail),
            };
        } elseif (!$redirect) {
            $findings[] = new Finding('spf_no_all', Level::Warn);
        }

        $lookups = count(array_filter($terms, fn (string $term): bool => preg_match('/^[+\-~?]?(include:|a(:|\/|$)|mx(:|\/|$)|ptr|exists:)|^redirect=/i', $term) === 1));

        $findings[] = $lookups > 10
            ? new Finding('spf_lookups', Level::Fail, ['n' => $lookups])
            : new Finding('spf_lookups_ok', Level::Ok, ['n' => $lookups]);

        if (array_filter($terms, fn (string $term): bool => preg_match('/^[+\-~?]?ptr/i', $term) === 1) !== []) {
            $findings[] = new Finding('spf_ptr', Level::Warn);
        }

        return new EmailAnalysis($record, $findings);
    }

    /**
     * DMARC (RFC 7489) record found at `_dmarc.<domain>`.
     *
     * @param list<string> $txts
     */
    public static function analyzeDmarc(array $txts): EmailAnalysis
    {
        $records = array_values(array_filter(array_map(self::clean(...), $txts), fn (string $value): bool => preg_match('/^v=DMARC1\s*(;|$)/i', $value) === 1));

        if ($records === []) {
            return new EmailAnalysis(null, [new Finding('dmarc_missing', Level::Fail)]);
        }

        $record = $records[0];
        $tags = self::tags($record);
        $policy = isset($tags['p']) ? strtolower($tags['p']) : null;
        $findings = [];

        if (count($records) > 1) {
            $findings[] = new Finding('dmarc_multiple', Level::Fail);
        }

        $findings[] = match ($policy) {
            'reject' => new Finding('dmarc_reject', Level::Ok),
            'quarantine' => new Finding('dmarc_quarantine', Level::Ok),
            'none' => new Finding('dmarc_none', Level::Warn),
            default => new Finding('dmarc_invalid', Level::Fail),
        };

        $pct = self::number($tags['pct'] ?? '100');

        if ($pct !== null && $pct < 100) {
            $findings[] = new Finding('dmarc_pct', Level::Warn, ['pct' => $pct]);
        }

        if (($tags['rua'] ?? '') === '') {
            $findings[] = new Finding('dmarc_no_rua', Level::Warn);
        }

        return new EmailAnalysis($record, $findings);
    }

    /**
     * DKIM (RFC 6376) key record at `<selector>._domainkey.<domain>`.
     *
     * @param list<string> $txts
     */
    public static function analyzeDkim(array $txts): EmailAnalysis
    {
        $record = null;

        foreach (array_map(self::clean(...), $txts) as $value) {
            if (preg_match('/(^|;)\s*p=/i', $value) === 1) {
                $record = $value;
                break;
            }
        }

        if ($record === null) {
            return new EmailAnalysis(null, [new Finding('dkim_none', Level::Info)]);
        }

        $tags = self::tags($record);
        $key = preg_replace('/\s+/', '', $tags['p'] ?? '') ?? '';

        if ($key === '') {
            return new EmailAnalysis($record, [new Finding('dkim_revoked', Level::Fail)]);
        }

        $findings = [];

        if (isset($tags['k']) && strtolower($tags['k']) === 'ed25519') {
            $findings[] = new Finding('dkim_ed25519', Level::Ok);
        } elseif (intdiv(strlen($key) * 3, 4) < 220) {
            $findings[] = new Finding('dkim_weak', Level::Warn);
        } else {
            $findings[] = new Finding('dkim_strong', Level::Ok);
        }

        if (isset($tags['t']) && in_array('y', explode(':', $tags['t']), true)) {
            $findings[] = new Finding('dkim_testing', Level::Warn);
        }

        return new EmailAnalysis($record, $findings);
    }

    /** A domain from a URL, an e-mail address or plain text: lower-case, no scheme, user, port, path or trailing dot. */
    public static function normalizeDomain(string $value): string
    {
        $domain = strtolower(trim($value));
        $domain = preg_replace('/^[a-z][a-z0-9+.\-]*:\/\//', '', $domain) ?? $domain;
        $domain = preg_replace('/^[^@]*@/', '', $domain) ?? $domain;
        $domain = preg_replace('/[\/?#:].*$/', '', $domain) ?? $domain;

        return preg_replace('/\.$/', '', $domain) ?? $domain;
    }

    public static function isSelector(string $value): bool
    {
        return preg_match('/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/', $value) === 1;
    }

    /** Removes the quotes DNS adds around TXT strings, joining the pieces of a split record. */
    private static function clean(string $value): string
    {
        $value = trim($value);
        $value = preg_replace('/^"|"$/', '', $value) ?? $value;

        return preg_replace('/"\s*"/', '', $value) ?? $value;
    }

    /** @return array<string, string> Tag name (lower-case) to value; a later duplicate replaces the earlier one. */
    private static function tags(string $record): array
    {
        $tags = [];

        foreach (explode(';', $record) as $part) {
            $part = trim($part);

            if ($part === '') {
                continue;
            }

            $index = strpos($part, '=');

            if ($index === false) {
                $tags[strtolower($part)] = '';
            } else {
                $tags[strtolower(trim(substr($part, 0, $index)))] = trim(substr($part, $index + 1));
            }
        }

        return $tags;
    }

    /** Like JavaScript's Number(): empty is 0, 0x/0b/0o prefixes and Infinity are numbers, anything else non-numeric is null. */
    private static function number(string $value): int|float|null
    {
        $value = trim($value);

        return match (true) {
            $value === '' => 0,
            preg_match('/^0[xX][0-9a-fA-F]+$/', $value) === 1 => hexdec(substr($value, 2)),
            preg_match('/^0[bB][01]+$/', $value) === 1 => bindec(substr($value, 2)),
            preg_match('/^0[oO][0-7]+$/', $value) === 1 => octdec(substr($value, 2)),
            in_array($value, ['Infinity', '+Infinity'], true) => INF,
            $value === '-Infinity' => -INF,
            is_numeric($value) => $value + 0,
            default => null,
        };
    }
}
