<?php

namespace App\Enums\Mcp;

use App\Enums\Concerns\Collectable;

/**
 * MCP revisions the endpoint answers. 2026-07-28 is stateless (no handshake); the older ones use `initialize`.
 */
enum McpProtocolVersion: string
{
    use Collectable;

    case V2026_07_28 = '2026-07-28';
    case V2025_11_25 = '2025-11-25';
    case V2025_06_18 = '2025-06-18';
    case V2025_03_26 = '2025-03-26';

    public static function latestLegacy(): self
    {
        return self::V2025_11_25;
    }

    /**
     * Revisions where every request mirrors its method (and target) in HTTP headers.
     */
    public function requiresRoutingHeaders(): bool
    {
        return $this === self::V2026_07_28;
    }
}
