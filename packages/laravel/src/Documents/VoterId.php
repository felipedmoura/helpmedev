<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Documents;

/** Voter registration (titulo de eleitor): 12 digits, the 9th and 10th identify the state. */
final class VoterId
{
    /** Digits 9-10 per federative unit; ZZ is the code for voters abroad. */
    public const UNITS = [
        'SP' => '01', 'MG' => '02', 'RJ' => '03', 'RS' => '04', 'BA' => '05', 'PR' => '06', 'CE' => '07',
        'PE' => '08', 'SC' => '09', 'GO' => '10', 'MA' => '11', 'PB' => '12', 'PA' => '13', 'ES' => '14',
        'PI' => '15', 'RN' => '16', 'AL' => '17', 'MT' => '18', 'MS' => '19', 'DF' => '20', 'SE' => '21',
        'AM' => '22', 'RO' => '23', 'AC' => '24', 'AP' => '25', 'RR' => '26', 'TO' => '27', 'ZZ' => '28',
    ];

    public static function isValid(string $value): bool
    {
        $digits = Digits::only($value);

        if (strlen($digits) !== 12) {
            return false;
        }

        $unit = substr($digits, 8, 2);

        if ((int) $unit < 1 || (int) $unit > 28) {
            return false;
        }

        [$first, $second] = self::checkDigits(Digits::of(substr($digits, 0, 8)), $unit);

        return $first === (int) $digits[10] && $second === (int) $digits[11];
    }

    public static function format(string $value): string
    {
        return preg_replace('/^(\d{4})(\d{4})(\d{4})$/', '$1 $2 $3', $value) ?? $value;
    }

    public static function generate(?string $uf = null): string
    {
        $sequence = Digits::random(8);
        $key = $uf !== null && isset(self::UNITS[strtoupper($uf)]) ? strtoupper($uf) : Digits::pick(array_keys(self::UNITS));
        $unit = self::UNITS[$key];

        return implode('', $sequence).$unit.implode('', self::checkDigits($sequence, $unit));
    }

    /**
     * @param list<int> $sequence
     * @return array{int, int}
     */
    private static function checkDigits(array $sequence, string $unit): array
    {
        $first = self::reduce(Digits::weightedSum($sequence, [2, 3, 4, 5, 6, 7, 8, 9]), $unit);
        $second = self::reduce(Digits::weightedSum([...Digits::of($unit), $first], [7, 8, 9]), $unit);

        return [$first, $second];
    }

    private static function reduce(int $sum, string $unit): int
    {
        $remainder = $sum % 11;

        if ($remainder === 10) {
            return 0;
        }

        return $remainder === 0 && ($unit === '01' || $unit === '02') ? 1 : $remainder;
    }
}
