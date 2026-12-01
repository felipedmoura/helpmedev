<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Documents;

/** CPF (Brazilian individual taxpayer number): 11 digits, two check digits. */
final class Cpf
{
    /** Ninth digit per fiscal region, keyed by UF. */
    public const REGIONS = [
        'RS' => 0,
        'DF' => 1, 'GO' => 1, 'MS' => 1, 'MT' => 1, 'TO' => 1,
        'AC' => 2, 'AM' => 2, 'AP' => 2, 'PA' => 2, 'RO' => 2, 'RR' => 2,
        'CE' => 3, 'MA' => 3, 'PI' => 3,
        'AL' => 4, 'PB' => 4, 'PE' => 4, 'RN' => 4,
        'BA' => 5, 'SE' => 5,
        'MG' => 6,
        'ES' => 7, 'RJ' => 7,
        'SP' => 8,
        'PR' => 9, 'SC' => 9,
    ];

    public static function isValid(string $value): bool
    {
        $digits = Digits::only($value);

        if (strlen($digits) !== 11 || Digits::allEqual($digits)) {
            return false;
        }

        $numbers = Digits::of($digits);

        return self::checkDigit(array_slice($numbers, 0, 9)) === $numbers[9]
            && self::checkDigit(array_slice($numbers, 0, 10)) === $numbers[10];
    }

    public static function format(string $value): string
    {
        return preg_replace('/^(\d{3})(\d{3})(\d{3})(\d{2})$/', '$1.$2.$3-$4', $value) ?? $value;
    }

    /** @param  string|null  $uf  Two-letter state whose fiscal region the number should carry. */
    public static function generate(bool $formatted = false, ?string $uf = null): string
    {
        $base = Digits::random(9);

        if ($uf !== null && isset(self::REGIONS[strtoupper($uf)])) {
            $base[8] = self::REGIONS[strtoupper($uf)];
        }

        if (Digits::allEqual(implode('', $base))) {
            $base[0]++;
        }

        $first = self::checkDigit($base);
        $second = self::checkDigit([...$base, $first]);
        $cpf = implode('', [...$base, $first, $second]);

        return $formatted ? self::format($cpf) : $cpf;
    }

    /** @param  list<int>  $digits */
    private static function checkDigit(array $digits): int
    {
        $length = count($digits);
        $weights = range($length + 1, 2);
        $remainder = (Digits::weightedSum($digits, $weights) * 10) % 11;

        return $remainder === 10 ? 0 : $remainder;
    }
}
