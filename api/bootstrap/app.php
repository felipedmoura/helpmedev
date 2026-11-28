<?php

use App\Exceptions\ApiExceptionRenderer;
use App\Http\Middleware\AssignRequestId;
use App\Http\Middleware\LogRequest;
use App\Http\Middleware\ReturnJson;
use App\Http\Middleware\SetLocale;
use App\Http\Middleware\TraceRequest;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api/index.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(static function (Middleware $middleware): void {
        // Only private-network hops (nginx / Docker gateway) may set forwarding headers.
        $middleware->trustProxies(at: ['127.0.0.1', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16']);

        // Global so that unmatched routes (404/405) also get a request id, a locale and a log line.
        $middleware->prepend([
            AssignRequestId::class,
            TraceRequest::class,
            LogRequest::class,
            SetLocale::class,
        ]);

        $middleware->prependToGroup('api', [
            ReturnJson::class,
        ]);

        $middleware->throttleApi();
    })
    ->withExceptions(static function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            static fn (Request $request): bool => $request->is('api/*') || $request->expectsJson(),
        );

        $exceptions->render(new ApiExceptionRenderer);
    })
    ->create();
