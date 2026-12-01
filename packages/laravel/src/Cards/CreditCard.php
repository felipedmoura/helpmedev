<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Cards;

use HelpMeDev\Laravel\Documents\Digits;

/** Credit card numbers: Luhn check, brand by prefix and synthetic test cards. It checks format, not that a card exists. */
final class CreditCard
{
    public static function luhn(string $digits): bool
    {
        $sum = 0;
        $double = false;

        for ($index = strlen($digits) - 1; $index >= 0; $index--) {
            $digit = (int) $digits[$index];

            if ($double) {
                $digit *= 2;
                $digit = $digit > 9 ? $digit - 9 : $digit;
            }

            $sum += $digit;
            $double = !$double;
        }

        return $sum % 10 === 0;
    }

    /** Brand by the longest matching issuer prefix; null when none matches. */
    public static function detectBrand(string $value): ?CardBrand
    {
        $digits = Digits::only($value);
        $best = null;
        $bestLength = 0;

        foreach (CardBrand::cases() as $brand) {
            foreach ($brand->prefixes() as $prefix) {
                if (str_starts_with($digits, $prefix) && strlen($prefix) > $bestLength) {
                    $best = $brand;
                    $bestLength = strlen($prefix);
                }
            }
        }

        return $best;
    }

    public static function validate(string $value): CardValidation
    {
        $digits = Digits::only($value);
        $brand = self::detectBrand($digits);
        $lengthOk = $brand !== null
            ? in_array(strlen($digits), $brand->lengths(), true)
            : strlen($digits) >= 12 && strlen($digits) <= 19;

        return new CardValidation(strlen($digits) > 1 && self::luhn($digits) && $lengthOk, $brand, $lengthOk);
    }

    public static function isValid(string $value): bool
    {
        return self::validate($value)->valid;
    }

    public static function format(string $number): string
    {
        return strlen($number) === 15
            ? (preg_replace('/^(\d{4})(\d{6})(\d{5})$/', '$1 $2 $3', $number) ?? $number)
            : trim(preg_replace('/(\d{4})(?=\d)/', '$1 ', $number) ?? $number);
    }

    /** @param  CardBrand|null  $brand  Null picks one at random. */
    public static function generate(?CardBrand $brand = null): GeneratedCard
    {
        $chosen = $brand ?? Digits::pick(CardBrand::cases());
        $length = Digits::pick($chosen->lengths());
        $prefix = Digits::pick($chosen->prefixes());
        $partial = $prefix.implode('', Digits::random($length - strlen($prefix) - 1));

        return new GeneratedCard(
            $chosen,
            $partial.self::luhnDigit($partial),
            str_pad((string) random_int(1, 12), 2, '0', STR_PAD_LEFT).'/'.substr((string) ((int) date('Y') + random_int(1, 6)), 2),
            implode('', Digits::random($chosen->cvvLength())),
        );
    }

    private static function luhnDigit(string $partial): int
    {
        for ($candidate = 0; $candidate < 10; $candidate++) {
            if (self::luhn($partial.$candidate)) {
                return $candidate;
            }
        }

        return 0;
    }
}
