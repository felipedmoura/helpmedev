<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Banking;

use HelpMeDev\Laravel\Documents\Digits;

/** Agency and account check digits for Banco do Brasil (001), Bradesco (237) and Itau (341). */
final class BankAccount
{
    public static function generate(Bank $bank): BankAccountNumber
    {
        return self::compute($bank, Digits::random($bank->agencyLength()), Digits::random($bank->accountLength()));
    }

    /**
     * Validates "agency[-dv] account[-dv]" (spaces, slashes, pipes, semicolons or commas between the parts).
     * The account check digit is required; the agency one is checked when given and the bank has one.
     */
    public static function isValid(Bank $bank, string $input): bool
    {
        $parts = array_values(array_filter(preg_split('/[\s\/|;,]+/', strtoupper($input)) ?: [], fn (string $part): bool => $part !== ''));

        if (count($parts) !== 2) {
            return false;
        }

        $agency = self::split($parts[0], $bank->agencyLength());
        $account = self::split($parts[1], $bank->accountLength());

        if ($agency === null || $account === null || $account[1] === null) {
            return false;
        }

        $expected = self::compute($bank, Digits::of($agency[0]), Digits::of($account[0]));

        if ($bank->hasAgencyDigit() && $agency[1] !== null && $agency[1] !== $expected->agencyDigit) {
            return false;
        }

        return $account[1] === $expected->accountDigit;
    }

    /** @return array{string, string|null}|null The digits and the check digit, null when the digits have the wrong length. */
    private static function split(string $part, int $length): ?array
    {
        $pieces = explode('-', $part);
        $clean = Digits::only($pieces[0]);
        $digit = isset($pieces[1]) ? trim($pieces[1]) : '';

        return strlen($clean) === $length ? [$clean, $digit !== '' ? $digit : null] : null;
    }

    /**
     * @param list<int> $agency
     * @param list<int> $account
     */
    private static function compute(Bank $bank, array $agency, array $account): BankAccountNumber
    {
        return match ($bank) {
            Bank::BancoDoBrasil => new BankAccountNumber(
                $bank, implode('', $agency), self::mod11($agency, [5, 4, 3, 2], bradesco: false),
                implode('', $account), self::mod11($account, [9, 8, 7, 6, 5, 4, 3, 2], bradesco: false),
            ),
            Bank::Bradesco => new BankAccountNumber(
                $bank, implode('', $agency), self::mod11($agency, [5, 4, 3, 2], bradesco: true),
                implode('', $account), self::mod11($account, [2, 7, 6, 5, 4, 3, 2], bradesco: true),
            ),
            Bank::Itau => new BankAccountNumber(
                $bank, implode('', $agency), null, implode('', $account), self::mod10([...$agency, ...$account]),
            ),
        };
    }

    /**
     * @param list<int> $digits
     * @param list<int> $weights
     */
    private static function mod11(array $digits, array $weights, bool $bradesco): string
    {
        $remainder = Digits::weightedSum($digits, $weights) % 11;
        $digit = 11 - $remainder;

        if ($bradesco) {
            return match ($remainder) {
                0 => '0',
                1 => 'P',
                default => (string) $digit,
            };
        }

        return $digit === 10 ? 'X' : (string) ($digit === 11 ? 0 : $digit);
    }

    /**
     * Itau: modulo 10 over agency + account, weights 2,1,2,1…, products above 9 add their digits.
     *
     * @param list<int> $digits
     */
    private static function mod10(array $digits): string
    {
        $sum = 0;

        foreach ($digits as $index => $digit) {
            $product = $digit * ($index % 2 === 0 ? 2 : 1);
            $sum += $product > 9 ? $product - 9 : $product;
        }

        return (string) ((10 - ($sum % 10)) % 10);
    }
}
