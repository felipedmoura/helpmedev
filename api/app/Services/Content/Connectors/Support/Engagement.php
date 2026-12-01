<?php

namespace App\Services\Content\Connectors\Support;

/**
 * Reduces a source's own counter (points, stars, likes) to 0-1 on a log scale, because one viral item is not a
 * hundred times better than a good one. Each connector chooses the value at which its audience's "very popular"
 * starts (`$saturation`): that is knowledge of the source, which is why it lives with the connector.
 */
final class Engagement
{
    public static function scale(int|float $value, int|float $saturation): float
    {
        if ($value <= 0 || $saturation <= 0) {
            return 0.0;
        }

        return round(min(1.0, log10(1 + $value) / log10(1 + $saturation)), 3);
    }

    /**
     * Weighted mean of scaled counters; weights are relative.
     *
     * @param list<array{0: int|float, 1: int|float, 2: float}> $parts [value, saturation, weight]
     */
    public static function blend(array $parts): float
    {
        $total = array_sum(array_column($parts, 2));

        if ($total <= 0) {
            return 0.0;
        }

        return round(array_sum(array_map(static fn (array $part): float => self::scale($part[0], $part[1]) * $part[2], $parts)) / $total, 3);
    }
}
