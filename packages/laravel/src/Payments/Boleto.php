<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Payments;

use DateTimeImmutable;
use DateTimeInterface;
use DateTimeZone;

/** Boleto "linha digitavel": bank boletos (47 digits) and utility or tax slips (48 digits). */
final class Boleto
{
    public static function isValid(string $line): bool
    {
        return self::parse($line) !== null;
    }

    /**
     * Validates every check digit and extracts the data; null when any digit or the length is wrong.
     *
     * @param DateTimeInterface|null $now Reference for the due-date cycle (the factor repeats from 1000 on 2025-02-22).
     */
    public static function parse(string $line, ?DateTimeInterface $now = null): ?BoletoInfo
    {
        $digits = preg_replace('/[\s.\-]/', '', $line) ?? '';

        if (preg_match('/^\d+$/', $digits) !== 1) {
            return null;
        }

        if (strlen($digits) === 47) {
            return self::parseBank($digits, $now ?? new DateTimeImmutable('now', new DateTimeZone('UTC')));
        }

        if (strlen($digits) === 48 && $digits[0] === '8') {
            return self::parseUtility($digits);
        }

        return null;
    }

    private static function parseBank(string $digits, DateTimeInterface $now): ?BoletoInfo
    {
        foreach ([substr($digits, 0, 10), substr($digits, 10, 11), substr($digits, 21, 11)] as $field) {
            if (self::mod10(substr($field, 0, -1)) !== (int) substr($field, -1)) {
                return null;
            }
        }

        $barcode = substr($digits, 0, 4).$digits[32].substr($digits, 33, 14).substr($digits, 4, 5).substr($digits, 10, 10).substr($digits, 21, 10);

        if (self::mod11Bank(substr($barcode, 0, 4).substr($barcode, 5)) !== (int) $barcode[4]) {
            return null;
        }

        $cents = (int) substr($digits, 37, 10);

        return new BoletoInfo(
            BoletoKind::Bank,
            substr($digits, 0, 3),
            $cents > 0 ? $cents : null,
            self::dueDate((int) substr($digits, 33, 4), $now),
            $barcode,
        );
    }

    private static function parseUtility(string $digits): ?BoletoInfo
    {
        $blocks = array_map(fn (int $start): string => substr($digits, $start, 12), [0, 12, 24, 36]);
        $useMod10 = $digits[2] === '6' || $digits[2] === '7';
        $checkDigit = fn (string $value): int => $useMod10 ? self::mod10($value) : self::mod11Utility($value);

        foreach ($blocks as $block) {
            if ($checkDigit(substr($block, 0, 11)) !== (int) $block[11]) {
                return null;
            }
        }

        $barcode = implode('', array_map(fn (string $block): string => substr($block, 0, 11), $blocks));

        if ($checkDigit(substr($barcode, 0, 3).substr($barcode, 4)) !== (int) $barcode[3]) {
            return null;
        }

        $cents = $digits[2] === '6' || $digits[2] === '8' ? (int) substr($barcode, 4, 11) : 0;

        return new BoletoInfo(BoletoKind::Utility, null, $cents > 0 ? $cents : null, null, $barcode);
    }

    /** The due-date factor repeats from 1000 on 2025-02-22: pick the cycle closest to `$now`. */
    private static function dueDate(int $factor, DateTimeInterface $now): ?DateTimeImmutable
    {
        if ($factor === 0) {
            return null;
        }

        $utc = new DateTimeZone('UTC');
        $candidates = [(new DateTimeImmutable('1997-10-07', $utc))->modify("+{$factor} days")];

        if ($factor >= 1000) {
            $candidates[] = (new DateTimeImmutable('2025-02-22', $utc))->modify('+'.($factor - 1000).' days');
        }

        usort($candidates, fn (DateTimeImmutable $left, DateTimeImmutable $right): int => abs($left->getTimestamp() - $now->getTimestamp()) <=> abs($right->getTimestamp() - $now->getTimestamp()));

        return $candidates[0];
    }

    private static function mod10(string $digits): int
    {
        $sum = 0;
        $weight = 2;

        for ($index = strlen($digits) - 1; $index >= 0; $index--) {
            $product = (int) $digits[$index] * $weight;
            $sum += $product > 9 ? $product - 9 : $product;
            $weight = $weight === 2 ? 1 : 2;
        }

        return (10 - ($sum % 10)) % 10;
    }

    private static function weightedMod11Sum(string $digits): int
    {
        $sum = 0;
        $weight = 2;

        for ($index = strlen($digits) - 1; $index >= 0; $index--) {
            $sum += (int) $digits[$index] * $weight;
            $weight = $weight === 9 ? 2 : $weight + 1;
        }

        return $sum;
    }

    private static function mod11Bank(string $digits): int
    {
        $digit = 11 - (self::weightedMod11Sum($digits) % 11);

        return in_array($digit, [0, 10, 11], true) ? 1 : $digit;
    }

    private static function mod11Utility(string $digits): int
    {
        $remainder = self::weightedMod11Sum($digits) % 11;

        return match (true) {
            $remainder === 0, $remainder === 1 => 0,
            $remainder === 10 => 1,
            default => 11 - $remainder,
        };
    }
}
