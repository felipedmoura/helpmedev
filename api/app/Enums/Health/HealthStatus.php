<?php

namespace App\Enums\Health;

enum HealthStatus: string
{
    case Up = 'up';
    case Degraded = 'degraded';
    case Down = 'down';
    case Unknown = 'unknown';

    public function isUp(): bool
    {
        return $this === self::Up;
    }
}
