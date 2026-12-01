<?php

namespace App\Enums\Content;

use App\Enums\Concerns\Collectable;

enum SourceHealth: string
{
    use Collectable;

    /** Never synchronized yet. */
    case Unknown = 'unknown';
    case Healthy = 'healthy';
    /** At least one recent failure, still below the failing threshold. */
    case Degraded = 'degraded';
    case Failing = 'failing';

    public const int DEGRADED_AFTER = 1;

    public const int FAILING_AFTER = 3;

    /**
     * Health after a run, from the number of consecutive failures (0 means the run succeeded).
     */
    public static function forFailures(int $consecutiveFailures): self
    {
        return match (true) {
            $consecutiveFailures >= self::FAILING_AFTER => self::Failing,
            $consecutiveFailures >= self::DEGRADED_AFTER => self::Degraded,
            default => self::Healthy,
        };
    }
}
