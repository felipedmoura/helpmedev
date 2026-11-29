<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Accepts http(s) URLs that point at a public hostname on a web port, without credentials.
 *
 * Mirrors netkit's webinspect.Parse. Netkit stays authoritative (it also checks every resolved address and every
 * redirect), this rule only rejects obvious mistakes and SSRF probes before the request leaves the API.
 */
final class PublicUrl implements ValidationRule
{
    public const int MAX_LENGTH = 2048;

    /** @var list<int> */
    private const array PORTS = [80, 443, 8080, 8443];

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (!is_string($value) || !self::passes($value)) {
            $fail('validation.public_url')->translate();
        }
    }

    public static function passes(string $url): bool
    {
        $url = self::normalize($url);

        if (strlen($url) > self::MAX_LENGTH) {
            return false;
        }

        $parts = parse_url($url);

        if ($parts === false || !in_array($parts['scheme'] ?? '', ['http', 'https'], true) || isset($parts['user']) || isset($parts['pass'])) {
            return false;
        }

        if (isset($parts['port']) && !in_array($parts['port'], self::PORTS, true)) {
            return false;
        }

        return isset($parts['host']) && PublicHostname::passes(strtolower($parts['host']));
    }

    /**
     * Adds the default scheme, as people type "example.com" rather than "https://example.com".
     */
    public static function normalize(string $url): string
    {
        $url = trim($url);

        return $url !== '' && !str_contains($url, '://') ? 'https://'.$url : $url;
    }
}
