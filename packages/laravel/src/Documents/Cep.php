<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Documents;

/** CEP (Brazilian postal code): 8 digits. There is no check digit, so validity means a well-formed code inside a state's range. */
final class Cep
{
    /** First five digits, as inclusive ranges per UF. */
    public const RANGES = [
        'SP' => [[1000, 19999]],
        'RJ' => [[20000, 28999]],
        'ES' => [[29000, 29999]],
        'MG' => [[30000, 39999]],
        'BA' => [[40000, 48999]],
        'SE' => [[49000, 49999]],
        'PE' => [[50000, 56999]],
        'AL' => [[57000, 57999]],
        'PB' => [[58000, 58999]],
        'RN' => [[59000, 59999]],
        'CE' => [[60000, 63999]],
        'PI' => [[64000, 64999]],
        'MA' => [[65000, 65999]],
        'PA' => [[66000, 68899]],
        'AP' => [[68900, 68999]],
        'AM' => [[69000, 69299], [69400, 69899]],
        'RR' => [[69300, 69399]],
        'AC' => [[69900, 69999]],
        'DF' => [[70000, 72799], [73000, 73699]],
        'GO' => [[72800, 72999], [73700, 76799]],
        'RO' => [[76800, 76999]],
        'TO' => [[77000, 77999]],
        'MT' => [[78000, 78899]],
        'MS' => [[79000, 79999]],
        'PR' => [[80000, 87999]],
        'SC' => [[88000, 89999]],
        'RS' => [[90000, 99999]],
    ];

    /** Well-formed (8 digits) and inside the range of some state. */
    public static function isValid(string $value): bool
    {
        return self::uf($value) !== null;
    }

    public static function format(string $value): string
    {
        return preg_replace('/^(\d{5})(\d{3})$/', '$1-$2', $value) ?? $value;
    }

    public static function generate(bool $formatted = false, ?string $uf = null): string
    {
        $key = $uf !== null && isset(self::RANGES[strtoupper($uf)]) ? strtoupper($uf) : Digits::pick(array_keys(self::RANGES));
        [$min, $max] = Digits::pick(self::RANGES[$key]);
        $cep = str_pad((string) random_int($min, $max), 5, '0', STR_PAD_LEFT).str_pad((string) random_int(0, 999), 3, '0', STR_PAD_LEFT);

        return $formatted ? self::format($cep) : $cep;
    }

    /** UF whose range holds the CEP, or null for a malformed or out-of-range value. */
    public static function uf(string $value): ?string
    {
        $digits = Digits::only($value);

        if (strlen($digits) !== 8) {
            return null;
        }

        $prefix = (int) substr($digits, 0, 5);

        foreach (self::RANGES as $uf => $ranges) {
            foreach ($ranges as [$min, $max]) {
                if ($prefix >= $min && $prefix <= $max) {
                    return $uf;
                }
            }
        }

        return null;
    }
}
