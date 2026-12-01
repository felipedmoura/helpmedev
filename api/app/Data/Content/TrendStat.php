<?php

namespace App\Data\Content;

/**
 * How much a topic or technology appears in published content, and whether that is rising.
 */
final readonly class TrendStat
{
    /** Share of the usual 48-hour volume (the previous seven days) the last 48 hours must exceed to count as rising. */
    public const float RISING_RATIO = 1.5;

    /** Fewer items than this in 48 hours is noise, not a trend. */
    public const int MIN_RECENT = 3;

    /**
     * @param int $count Items in the last 30 days.
     * @param int $recent Items in the last 48 hours.
     * @param float $trend Last 48 hours against the typical 48 hours of the previous seven days, smoothed: 1.0 is usual,
     *                     2.0 is twice as much.
     */
    public function __construct(
        public string $id,
        public ?string $name,
        public int $count,
        public int $recent,
        public float $trend,
        public bool $trending,
    ) {}

    /**
     * @param int $prior Items in the seven days before the last 48 hours.
     */
    public static function from(string $id, ?string $name, int $count, int $recent, int $prior): self
    {
        $typical = $prior * 48 / (7 * 24);
        $trend = round(($recent + 1) / ($typical + 1), 2);

        return new self($id, $name, $count, $recent, $trend, $recent >= self::MIN_RECENT && $trend >= self::RISING_RATIO);
    }
}
