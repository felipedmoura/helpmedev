<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Banking;

/** Banks whose agency and account check digits are supported. */
enum Bank: string
{
    case BancoDoBrasil = '001';
    case Bradesco = '237';
    case Itau = '341';

    public function agencyLength(): int
    {
        return 4;
    }

    public function accountLength(): int
    {
        return match ($this) {
            self::BancoDoBrasil => 8,
            self::Bradesco => 7,
            self::Itau => 5,
        };
    }

    public function hasAgencyDigit(): bool
    {
        return $this !== self::Itau;
    }
}
