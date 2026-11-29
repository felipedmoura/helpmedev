<?php

namespace App\Enums\Mcp;

/**
 * JSON-RPC methods the MCP endpoint understands. Anything else is answered with MethodNotFound.
 */
enum McpMethod: string
{
    /** Stateless discovery (2026-07-28). */
    case Discover = 'server/discover';
    /** Legacy handshake (2025-11-25 and earlier), still answered for older clients. */
    case Initialize = 'initialize';
    case Ping = 'ping';
    case ToolsList = 'tools/list';
    case ToolsCall = 'tools/call';

    /**
     * Methods whose target is mirrored in the `Mcp-Name` header (2026-07-28).
     */
    public function hasName(): bool
    {
        return $this === self::ToolsCall;
    }
}
