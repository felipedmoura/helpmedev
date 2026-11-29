<?php

namespace App\Enums\Mcp;

/**
 * How an MCP tool call ended, as recorded in the audit log.
 */
enum McpToolOutcome: string
{
    case Ok = 'ok';
    case InvalidInput = 'invalid_input';
    case RateLimited = 'rate_limited';
    case Unavailable = 'unavailable';
}
