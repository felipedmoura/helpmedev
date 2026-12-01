<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Documents;

/** Formats or strips the punctuation of a CPF (11 digits), CNPJ (14 characters) or CEP (8 digits); anything else is kept. */
final class DocumentMask
{
    public static function format(string $value): string
    {
        return self::apply($value, strip: false);
    }

    public static function strip(string $value): string
    {
        return self::apply($value, strip: true);
    }

    private static function apply(string $line, bool $strip): string
    {
        $value = trim($line);

        if ($value === '') {
            return '';
        }

        $digits = Digits::only($value);
        $alphanumeric = Cnpj::normalize($value);
        $isAlphanumericCnpj = strlen($alphanumeric) === 14 && preg_match('/^[0-9A-Z.\-\/\s]+$/i', $value) === 1;

        if ($strip) {
            if (preg_match('/^[\d.\-\/\s]+$/', $value) === 1 && in_array(strlen($digits), [8, 11, 14], true)) {
                return $digits;
            }

            return $isAlphanumericCnpj ? $alphanumeric : $value;
        }

        if (preg_match('/^[\d.\-\/\s]+$/', $value) === 1) {
            return match (strlen($digits)) {
                11 => Cpf::format($digits),
                14 => Cnpj::format($digits),
                8 => Cep::format($digits),
                default => $value,
            };
        }

        return $isAlphanumericCnpj ? Cnpj::format($alphanumeric) : $value;
    }
}
