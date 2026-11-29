<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Accepts a CNPJ already normalized to 14 characters, numeric or alphanumeric (Receita Federal, 2026): twelve
 * characters [0-9A-Z] and two modulo-11 check digits where each character counts as its ASCII code minus 48.
 */
final class Cnpj implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (!is_string($value) || !self::passes($value)) {
            $fail('validation.cnpj')->translate();
        }
    }

    public static function normalize(string $value): string
    {
        return strtoupper((string) preg_replace('/[\s.\/\-]/', '', $value));
    }

    public static function passes(string $cnpj): bool
    {
        if (preg_match('/^[0-9A-Z]{12}\d{2}$/', $cnpj) !== 1 || count_chars($cnpj, 3) === $cnpj[0]) {
            return false;
        }

        return self::checkDigit(substr($cnpj, 0, 12)) === $cnpj[12] && self::checkDigit(substr($cnpj, 0, 13)) === $cnpj[13];
    }

    private static function checkDigit(string $base): string
    {
        $sum = 0;
        $weight = 2;

        for ($i = strlen($base) - 1; $i >= 0; $i--) {
            $sum += (ord($base[$i]) - 48) * $weight;
            $weight = $weight === 9 ? 2 : $weight + 1;
        }

        $rest = $sum % 11;

        return (string) ($rest < 2 ? 0 : 11 - $rest);
    }
}
