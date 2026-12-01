<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Documents;

/** CNH (driver's license registration number): 11 digits, two check digits. */
final class Cnh
{
    public static function isValid(string $value): bool
    {
        $digits = Digits::only($value);

        if (strlen($digits) !== 11 || Digits::allEqual($digits)) {
            return false;
        }

        $numbers = Digits::of($digits);
        $checkDigits = self::checkDigits(array_slice($numbers, 0, 9));

        return $checkDigits !== null && $checkDigits === [$numbers[9], $numbers[10]];
    }

    public static function generate(): string
    {
        do {
            $base = Digits::random(9);
            $checkDigits = Digits::allEqual(implode('', $base)) ? null : self::checkDigits($base);
        } while ($checkDigits === null);

        return implode('', [...$base, ...$checkDigits]);
    }

    /**
     * Both check digits, or null when the second one would be negative (no valid CNH has that prefix).
     *
     * @param list<int> $base
     * @return array{int, int}|null
     */
    private static function checkDigits(array $base): ?array
    {
        $sum = 0;

        foreach ($base as $index => $digit) {
            $sum += $digit * (9 - $index);
        }

        $first = $sum % 11;
        $discount = 0;

        if ($first >= 10) {
            $first = 0;
            $discount = 2;
        }

        $sum = 0;

        foreach ($base as $index => $digit) {
            $sum += $digit * ($index + 1);
        }

        $raw = $sum % 11;
        $second = $raw >= 10 ? 0 : $raw - $discount;

        return $second < 0 ? null : [$first, $second];
    }
}
