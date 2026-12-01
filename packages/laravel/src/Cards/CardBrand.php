<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Cards;

enum CardBrand: string
{
    case Visa = 'visa';
    case Mastercard = 'mastercard';
    case Amex = 'amex';
    case Elo = 'elo';
    case Hipercard = 'hipercard';
    case Diners = 'diners';
    case Discover = 'discover';
    case Jcb = 'jcb';

    /** Issuer prefixes (BIN ranges). */
    public function prefixes(): array
    {
        return match ($this) {
            self::Visa => ['4'],
            self::Mastercard => ['51', '52', '53', '54', '55', '2221', '2420', '2720'],
            self::Amex => ['34', '37'],
            self::Elo => ['636368', '438935', '504175', '451416', '509048', '627780'],
            self::Hipercard => ['606282', '3841'],
            self::Diners => ['36', '300', '305'],
            self::Discover => ['6011', '65', '644'],
            self::Jcb => ['3528', '3589', '3540'],
        };
    }

    /** @return list<int> */
    public function lengths(): array
    {
        return match ($this) {
            self::Amex => [15],
            self::Diners => [14],
            default => [16],
        };
    }

    public function cvvLength(): int
    {
        return $this === self::Amex ? 4 : 3;
    }
}
