<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Context;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/**
 * Correlates logs across the proxy, the API, queued jobs and internal services.
 *
 * An incoming X-Request-Id (e.g. from nginx) is reused only when it is a safe
 * token; anything else is replaced so clients cannot inject into log lines.
 */
final class AssignRequestId
{
    public const string HEADER = 'X-Request-Id';

    private const string PATTERN = '/^[A-Za-z0-9._-]{8,128}$/';

    /**
     * @param Closure(Request): Response $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $incoming = $request->headers->get(self::HEADER);
        $requestId = is_string($incoming) && preg_match(self::PATTERN, $incoming) === 1
            ? $incoming
            : (string) Str::uuid7();

        Context::add('request_id', $requestId);

        $response = $next($request);
        $response->headers->set(self::HEADER, $requestId);

        return $response;
    }
}
