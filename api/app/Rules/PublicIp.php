<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Accepts IPv4 and IPv6 literals that are routable on the public internet (no private, loopback, link-local or
 * reserved ranges). Netkit applies a stricter check again; this rejects obvious probes before they leave the API.
 */
final class PublicIp implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (!is_string($value) || !self::passes($value)) {
            $fail('validation.public_ip')->translate();
        }
    }

    /**
     * Ranges PHP's filter flags let through but that are not routable on the public internet. Same list as netkit.
     *
     * @var list<string>
     */
    private const array EXTRA_BLOCKED = [
        '100.64.0.0/10', '192.0.0.0/24', '192.0.2.0/24', '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24',
        '64:ff9b::/96', '100::/64', '2001:db8::/32', '2002::/16',
    ];

    public static function passes(string $ip): bool
    {
        $ip = trim($ip);

        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false
            || str_starts_with(strtolower($ip), '::ffff:')) {
            return false;
        }

        foreach (self::EXTRA_BLOCKED as $range) {
            if (self::inRange($ip, $range)) {
                return false;
            }
        }

        return true;
    }

    private static function inRange(string $ip, string $cidr): bool
    {
        [$subnet, $bits] = explode('/', $cidr);
        $address = inet_pton($ip);
        $network = inet_pton($subnet);

        if ($address === false || $network === false || strlen($address) !== strlen($network)) {
            return false;
        }

        $bytes = intdiv((int) $bits, 8);
        $rest = (int) $bits % 8;

        if (substr($address, 0, $bytes) !== substr($network, 0, $bytes)) {
            return false;
        }

        if ($rest === 0) {
            return true;
        }

        $mask = (0xFF << (8 - $rest)) & 0xFF;

        return (ord($address[$bytes]) & $mask) === (ord($network[$bytes]) & $mask);
    }
}
