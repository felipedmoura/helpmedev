<?php

namespace App\Events\Web;

/**
 * Dispatched after a site's public files were read. Carries neither the URL nor any content: both are user data.
 */
final readonly class SiteFilesRead
{
    public function __construct(
        public int $found,
        public int $failed,
        public int $durationMs,
    ) {}
}
