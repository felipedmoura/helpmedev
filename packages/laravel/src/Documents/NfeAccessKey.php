<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Documents;

/** Access key of an NF-e, NFC-e, CT-e, MDF-e or CT-e OS: 44 characters, one check digit (modulo 11). */
final class NfeAccessKey
{
    /** IBGE state codes used in the first two characters. */
    public const UF_CODES = [
        'RO' => '11', 'AC' => '12', 'AM' => '13', 'RR' => '14', 'PA' => '15', 'AP' => '16', 'TO' => '17',
        'MA' => '21', 'PI' => '22', 'CE' => '23', 'RN' => '24', 'PB' => '25', 'PE' => '26', 'AL' => '27',
        'SE' => '28', 'BA' => '29', 'MG' => '31', 'ES' => '32', 'RJ' => '33', 'SP' => '35', 'PR' => '41',
        'SC' => '42', 'RS' => '43', 'MS' => '50', 'MT' => '51', 'GO' => '52', 'DF' => '53',
    ];

    /** Fiscal document models by their two-digit code. */
    public const MODELS = ['55' => 'NF-e', '65' => 'NFC-e', '57' => 'CT-e', '58' => 'MDF-e', '67' => 'CT-e OS'];

    /** The check digit of the first 43 characters (digits or letters, valued as ASCII code minus 48). */
    public static function checkDigit(string $first43): int
    {
        $weight = 2;
        $sum = 0;

        for ($index = strlen($first43) - 1; $index >= 0; $index--) {
            $sum += (ord($first43[$index]) - 48) * $weight;
            $weight = $weight === 9 ? 2 : $weight + 1;
        }

        $remainder = $sum % 11;

        return $remainder < 2 ? 0 : 11 - $remainder;
    }

    public static function isValid(string $value): bool
    {
        return self::parse($value) !== null;
    }

    /** Reads the parts of a key; null when the length, check digit, state code or month is wrong. */
    public static function parse(string $value): ?NfeAccessKeyInfo
    {
        $key = strtoupper(preg_replace('/[\s.\-]/', '', $value) ?? '');

        if (preg_match('/^[0-9A-Z]{44}$/', $key) !== 1 || (string) self::checkDigit(substr($key, 0, 43)) !== $key[43]) {
            return null;
        }

        $uf = array_search(substr($key, 0, 2), self::UF_CODES, true);
        $month = (int) substr($key, 4, 2);

        if (($uf === false && substr($key, 0, 2) !== '91') || $month < 1 || $month > 12) {
            return null;
        }

        $cnpj = substr($key, 6, 14);

        return new NfeAccessKeyInfo(
            uf: $uf === false ? 'AN' : $uf,
            year: '20'.substr($key, 2, 2),
            month: substr($key, 4, 2),
            cnpj: $cnpj,
            cnpjValid: Cnpj::isValid($cnpj),
            model: substr($key, 20, 2),
            series: (int) substr($key, 22, 3),
            number: (int) substr($key, 25, 9),
            emission: $key[34],
        );
    }

    /** A valid key with a generated CNPJ, for tests and fixtures. */
    public static function generate(string $uf = 'SP', string $model = '55'): string
    {
        $code = self::UF_CODES[strtoupper($uf)] ?? '35';
        $rest = $model.str_pad((string) random_int(0, 9), 3, '0', STR_PAD_LEFT).implode('', Digits::random(9)).'1'.implode('', Digits::random(8));
        $base = $code.date('ym').Cnpj::generate().$rest;

        return $base.self::checkDigit($base);
    }
}
