<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Lets browsers, proxies and CDNs reuse an answer for a short time: used for content that is the same for everyone
 * (`public`) and changes slowly. Labels follow the request language, so it varies on `Accept-Language`. Errors are
 * never cached.
 *
 * Usage: `PublicCache::class.':60'` (seconds).
 */
final class PublicCache
{
    /**
     * @param Closure(Request): Response $next
     */
    public function handle(Request $request, Closure $next, string $seconds = '60'): Response
    {
        $response = $next($request);

        if ($response->isSuccessful()) {
            $response->headers->set('Cache-Control', 'public, max-age='.max(0, (int) $seconds));
            $response->setVary('Accept-Language', false);
        }

        return $response;
    }
}
