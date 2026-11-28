<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

/**
 * Emits one structured line per API request. Deliberately excludes client IP,
 * query string and body: tool input is user data and stays out of logs.
 */
final class LogRequest
{
    /**
     * @param Closure(Request): Response $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $startedAt = hrtime(true);

        $response = $next($request);

        // Container liveness probes would otherwise dominate the log stream.
        if ($request->is('up')) {
            return $response;
        }

        Log::info('http.request', [
            'method' => $request->method(),
            'route' => $request->route()?->uri() ?? $request->path(),
            'status' => $response->getStatusCode(),
            'duration_ms' => (int) round((hrtime(true) - $startedAt) / 1e6),
        ]);

        return $response;
    }
}
