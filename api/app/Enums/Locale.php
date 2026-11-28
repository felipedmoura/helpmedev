<?php

namespace App\Enums;

use App\Enums\Concerns\Collectable;

/**
 * Supported UI/API locales. English is the source and fallback locale.
 */
enum Locale: string
{
    use Collectable;

    case En = 'en';
    case Pt = 'pt';
    case Es = 'es';
    case Fr = 'fr';

    public static function fallback(): self
    {
        return self::En;
    }
}
