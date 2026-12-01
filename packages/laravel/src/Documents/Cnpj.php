<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Documents;

/** CNPJ (Brazilian company number), numeric or alphanumeric (valid since July 2026): 14 characters, two check digits. */
final class Cnpj
{
    private const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    public static function normalize(string $value): string
    {
        return strtoupper(preg_replace('/[^0-9A-Za-z]/', '', $value) ?? '');
    }

    public static function isValid(string $value): bool
    {
        $cnpj = self::normalize($value);

        if (preg_match('/^[0-9A-Z]{12}[0-9]{2}$/', $cnpj) !== 1 || Digits::allEqual($cnpj)) {
            return false;
        }

        return (string) self::checkDigit(substr($cnpj, 0, 12)) === $cnpj[12]
            && (string) self::checkDigit(substr($cnpj, 0, 13)) === $cnpj[13];
    }

    public static function format(string $value): string
    {
        return preg_replace('/^(\w{2})(\w{3})(\w{3})(\w{4})(\w{2})$/', '$1.$2.$3/$4-$5', $value) ?? $value;
    }

    public static function generate(bool $formatted = false, bool $alphanumeric = false): string
    {
        $alphabet = str_split($alphanumeric ? self::ALPHABET : substr(self::ALPHABET, 0, 10));
        $root = '';

        for ($index = 0; $index < 8; $index++) {
            $root .= Digits::pick($alphabet);
        }

        if (Digits::allEqual($root)) {
            $root = substr($root, 0, 7).(str_ends_with($root, '1') ? '2' : '1');
        }

        $body = $root.'0001';
        $first = self::checkDigit($body);
        $second = self::checkDigit($body.$first);
        $cnpj = $body.$first.$second;

        return $formatted ? self::format($cnpj) : $cnpj;
    }

    /** Every character is worth its ASCII code minus 48, which keeps numeric CNPJs unchanged. */
    private static function checkDigit(string $chars): int
    {
        $weight = 2;
        $sum = 0;

        for ($index = strlen($chars) - 1; $index >= 0; $index--) {
            $sum += (ord($chars[$index]) - 48) * $weight;
            $weight = $weight === 9 ? 2 : $weight + 1;
        }

        $remainder = $sum % 11;

        return $remainder < 2 ? 0 : 11 - $remainder;
    }
}
