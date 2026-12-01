<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Documents;

/**
 * Digit helpers shared by the document classes. Mirrors web-ui's `Kit/random.ts`, so a number is valid here
 * exactly when it is valid on the website.
 */
final class Digits
{
    public static function only(string $value): string
    {
        return preg_replace('/\D/', '', $value) ?? '';
    }

    /** @return list<int> */
    public static function of(string $value): array
    {
        return array_map('intval', str_split(self::only($value)));
    }

    /** True when the value is non-empty and made of one repeated character (e.g. 111.111.111-11). */
    public static function allEqual(string $value): bool
    {
        return $value !== '' && count_chars($value, 3) === $value[0];
    }

    /**
     * Sum of digit x weight, using as many weights as digits.
     *
     * @param list<int> $digits
     * @param list<int> $weights
     */
    public static function weightedSum(array $digits, array $weights): int
    {
        $sum = 0;

        foreach ($digits as $index => $digit) {
            $sum += $digit * ($weights[$index] ?? 0);
        }

        return $sum;
    }

    /** @return list<int> */
    public static function random(int $length): array
    {
        $digits = [];

        for ($index = 0; $index < $length; $index++) {
            $digits[] = random_int(0, 9);
        }

        return $digits;
    }

    /**
     * @template T
     *
     * @param non-empty-list<T> $items
     * @return T
     */
    public static function pick(array $items): mixed
    {
        return $items[random_int(0, count($items) - 1)];
    }
}
