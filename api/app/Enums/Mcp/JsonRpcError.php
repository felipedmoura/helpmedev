<?php

namespace App\Enums\Mcp;

use Symfony\Component\HttpFoundation\Response;

/**
 * JSON-RPC 2.0 and MCP error codes used by the MCP endpoint, with the HTTP status each one travels with.
 */
enum JsonRpcError: int
{
    case ParseError = -32700;
    case InvalidRequest = -32600;
    case MethodNotFound = -32601;
    case InvalidParams = -32602;
    case InternalError = -32603;
    /** Implementation-defined range (-32000..-32019): the client exceeded the endpoint rate limit. */
    case RateLimited = -32000;
    /** Implementation-defined: missing or wrong bearer token on a private deployment. */
    case Unauthorized = -32001;
    /** Implementation-defined: the request comes from a browser origin that is not allowed. */
    case ForbiddenOrigin = -32002;
    case HeaderMismatch = -32020;
    case UnsupportedProtocolVersion = -32022;

    public function status(): int
    {
        return match ($this) {
            self::ParseError, self::InvalidRequest, self::HeaderMismatch, self::UnsupportedProtocolVersion => Response::HTTP_BAD_REQUEST,
            self::MethodNotFound => Response::HTTP_NOT_FOUND,
            self::RateLimited => Response::HTTP_TOO_MANY_REQUESTS,
            self::Unauthorized => Response::HTTP_UNAUTHORIZED,
            self::ForbiddenOrigin => Response::HTTP_FORBIDDEN,
            self::InvalidParams, self::InternalError => Response::HTTP_OK,
        };
    }

    /**
     * Protocol messages stay in English: they are read by MCP clients and models, not shown to people.
     */
    public function message(): string
    {
        return match ($this) {
            self::ParseError => 'Parse error: the body is not JSON.',
            self::InvalidRequest => 'Invalid request: expected one JSON-RPC 2.0 request or notification.',
            self::MethodNotFound => 'Method not found.',
            self::InvalidParams => 'Invalid params.',
            self::InternalError => 'Internal error.',
            self::RateLimited => 'Too many requests. Retry after the Retry-After delay.',
            self::Unauthorized => 'A valid bearer token is required.',
            self::ForbiddenOrigin => 'This origin may not call the MCP endpoint.',
            self::HeaderMismatch => 'A required MCP header is missing or does not match the request body.',
            self::UnsupportedProtocolVersion => 'Unsupported protocol version.',
        };
    }
}
