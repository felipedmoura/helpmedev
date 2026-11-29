<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Accepts a Brazilian postal code already normalized to 8 digits.
 */
final class Cep implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (!is_string($value) || preg_match('/^\d{8}$/', $value) !== 1) {
            $fail('validation.cep')->translate();
        }
    }

    public static function normalize(string $value): string
    {
        return (string) preg_replace('/[\s.\-]/', '', $value);
    }
}
