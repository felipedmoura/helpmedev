<?php

namespace App\Enums\Concerns;

/**
 * @phpstan-require-implements \BackedEnum
 */
trait Collectable
{
    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(
            static fn (self $case): string => (string) $case->value,
            self::cases(),
        );
    }
}
