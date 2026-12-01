<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Documents;

/** PIS/PASEP/NIS: 11 digits, one check digit. */
final class Pis
{
    private const WEIGHTS = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    public static function isValid(string $value): bool
    {
        $digits = Digits::only($value);

        return strlen($digits) === 11
            && !Digits::allEqual($digits)
            && self::checkDigit(array_slice(Digits::of($digits), 0, 10)) === (int) $digits[10];
    }

    public static function format(string $value): string
    {
        return preg_replace('/^(\d{3})(\d{5})(\d{2})(\d)$/', '$1.$2.$3-$4', $value) ?? $value;
    }

    public static function generate(bool $formatted = false): string
    {
        $base = Digits::random(10);
        $pis = implode('', [...$base, self::checkDigit($base)]);

        return $formatted ? self::format($pis) : $pis;
    }

    /** @param  list<int>  $digits */
    private static function checkDigit(array $digits): int
    {
        $digit = 11 - (Digits::weightedSum($digits, self::WEIGHTS) % 11);

        return $digit >= 10 ? 0 : $digit;
    }
}
