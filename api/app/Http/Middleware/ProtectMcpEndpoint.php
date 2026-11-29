<?php

namespace App\Http\Middleware;

use App\Enums\Mcp\JsonRpcError;
use App\Exceptions\Mcp\McpProtocolException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Streamable HTTP requirements before any MCP message is read:
 * - a browser `Origin` must be allowed (DNS-rebinding protection), non-browser clients send none;
 * - on private deployments (`MCP_TOKEN` set) a matching bearer token is required.
 */
final class ProtectMcpEndpoint
{
    /**
     * @param Closure(Request): Response $next
     *
     * @throws McpProtocolException
     */
    public function handle(Request $request, Closure $next): Response
    {
        $origin = $request->headers->get('Origin');

        if ($origin !== null && !in_array(rtrim($origin, '/'), $this->allowedOrigins(), true)) {
            throw new McpProtocolException(JsonRpcError::ForbiddenOrigin);
        }

        $token = config('helpmedev.mcp.token');

        if (is_string($token) && $token !== '' && !hash_equals($token, (string) $request->bearerToken())) {
            throw new McpProtocolException(JsonRpcError::Unauthorized, headers: ['WWW-Authenticate' => 'Bearer']);
        }

        return $next($request);
    }

    /**
     * The app's own origin plus the CORS allow-list.
     *
     * @return list<string>
     */
    private function allowedOrigins(): array
    {
        $url = parse_url((string) config('app.url'));
        $own = isset($url['scheme'], $url['host'])
            ? $url['scheme'].'://'.$url['host'].(isset($url['port']) ? ':'.$url['port'] : '')
            : null;
        /** @var list<string> $cors */
        $cors = config('cors.allowed_origins', []);

        return array_values(array_filter([$own, ...array_map(static fn (string $value): string => rtrim($value, '/'), $cors)]));
    }
}
