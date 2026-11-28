<?php

namespace App\Http\Middleware;

use App\Enums\Locale;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

/**
 * Resolves the response locale from Accept-Language (e.g. `pt-BR` → `pt`),
 * falling back to English.
 */
final class SetLocale
{
    /**
     * @param Closure(Request): Response $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $locale = Locale::tryFrom((string) $request->getPreferredLanguage(Locale::values())) ?? Locale::fallback();

        App::setLocale($locale->value);

        $response = $next($request);
        $response->headers->set('Content-Language', $locale->value);

        return $response;
    }
}
