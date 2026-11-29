<?php

namespace App\Events\Mcp;

use App\Enums\Mcp\McpToolName;
use App\Enums\Mcp\McpToolOutcome;

/**
 * Dispatched after every MCP tool call. Carries no arguments or results on purpose: they are user data.
 */
final readonly class McpToolCalled
{
    public function __construct(
        public McpToolName $tool,
        public McpToolOutcome $outcome,
        public int $durationMs,
    ) {}
}
