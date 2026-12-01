<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Security;

use HelpMeDev\Laravel\Analysis\Finding;
use HelpMeDev\Laravel\Analysis\Level;

/** Content-Security-Policy analyzer: parses the header value and reports common weaknesses. */
final class Csp
{
    private const SCRIPT_LIKE = ['script-src', 'script-src-elem', 'default-src'];

    /** Null when the policy is empty. A leading `Content-Security-Policy(-Report-Only):` is accepted. */
    public static function analyze(string $policy): ?CspAnalysis
    {
        $text = trim(preg_replace('/^content-security-policy(-report-only)?:\s*/i', '', trim($policy)) ?? '');

        if ($text === '') {
            return null;
        }

        $directives = [];
        /** @var array<string, list<string>> $map The last duplicate wins. */
        $map = [];

        foreach (explode(';', $text) as $part) {
            $part = trim($part);

            if ($part === '') {
                continue;
            }

            $values = preg_split('/\s+/', $part) ?: [];
            $name = strtolower((string) array_shift($values));
            $directives[] = new CspDirective($name, $values);
            $map[$name] = $values;
        }

        $effective = fn (string $name): ?array => $map[$name] ?? $map['default-src'] ?? null;
        $findings = [];

        if (!isset($map['default-src'])) {
            $findings[] = new Finding('no_default_src', Level::Warn);
        }

        foreach (self::SCRIPT_LIKE as $name) {
            $values = $map[$name] ?? null;

            if ($values === null) {
                continue;
            }

            $hasNonceOrHash = array_filter($values, fn (string $value): bool => str_starts_with($value, "'nonce-") || str_starts_with($value, "'sha")) !== [];

            if (in_array("'unsafe-inline'", $values, true) && !$hasNonceOrHash) {
                $findings[] = new Finding('unsafe_inline', Level::Fail, ['directive' => $name]);
            }

            if (in_array("'unsafe-eval'", $values, true)) {
                $findings[] = new Finding('unsafe_eval', Level::Fail, ['directive' => $name]);
            }

            if (array_intersect(['*', 'data:', 'http:', 'https:'], $values) !== []) {
                $findings[] = new Finding('wildcard_source', Level::Fail, ['directive' => $name]);
            }
        }

        $object = $effective('object-src');

        if ($object === null || !(in_array("'none'", $object, true) || $object === [])) {
            $findings[] = new Finding('object_src', Level::Warn);
        }

        if (!isset($map['base-uri'])) {
            $findings[] = new Finding('no_base_uri', Level::Warn);
        }

        if (!isset($map['frame-ancestors'])) {
            $findings[] = new Finding('no_frame_ancestors', Level::Warn);
        }

        if (!isset($map['form-action'])) {
            $findings[] = new Finding('no_form_action', Level::Info);
        }

        if (!isset($map['report-uri']) && !isset($map['report-to'])) {
            $findings[] = new Finding('no_reporting', Level::Info);
        }

        if (in_array("'strict-dynamic'", $map['script-src'] ?? [], true)) {
            $findings[] = new Finding('strict_dynamic', Level::Ok);
        }

        if (isset($map['upgrade-insecure-requests'])) {
            $findings[] = new Finding('upgrade_insecure', Level::Ok);
        }

        $onlyGood = array_filter($findings, fn (Finding $finding): bool => $finding->level !== Level::Info && $finding->level !== Level::Ok) === [];

        if ($onlyGood) {
            array_unshift($findings, new Finding('solid', Level::Ok));
        }

        return new CspAnalysis($directives, $findings);
    }
}
