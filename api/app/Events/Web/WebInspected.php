<?php

namespace App\Events\Web;

/**
 * Dispatched after a web inspection. Carries neither the URL nor any header: both are user data.
 */
final readonly class WebInspected
{
    public function __construct(
        public int $hops,
        public ?int $finalStatus,
        public bool $failed,
        public int $durationMs,
    ) {}
}
