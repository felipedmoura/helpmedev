<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Documents;

/** RENAVAM (vehicle registry number): 11 digits, one check digit. The legacy 9-digit form is accepted. */
final class Renavam
{
    private const WEIGHTS = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    public static function isValid(string $value): bool
    {
        $raw = Digits::only($value);
        $digits = strlen($raw) === 9 ? '00'.$raw : $raw;

        return strlen($digits) === 11
            && !Digits::allEqual($digits)
            && self::checkDigit(array_slice(Digits::of($digits), 0, 10)) === (int) $digits[10];
    }

    public static function generate(): string
    {
        $base = Digits::random(10);

        return implode('', [...$base, self::checkDigit($base)]);
    }

    /** @param  list<int>  $digits */
    private static function checkDigit(array $digits): int
    {
        $remainder = (Digits::weightedSum($digits, self::WEIGHTS) * 10) % 11;

        return $remainder === 10 ? 0 : $remainder;
    }
}
