<?php

use App\Enums\RateLimit;
use App\Http\Controllers\BrLookupController;
use App\Http\Controllers\ContentController;
use App\Http\Controllers\DnsController;
use App\Http\Controllers\DomainRdapController;
use App\Http\Controllers\ExternalResourceController;
use App\Http\Controllers\McpController;
use App\Http\Controllers\MetaController;
use App\Http\Controllers\RoadmapController;
use App\Http\Controllers\TlsCheckController;
use App\Http\Controllers\WebFilesController;
use App\Http\Controllers\WebInspectController;
use App\Http\Middleware\ProtectMcpEndpoint;
use App\Http\Middleware\PublicCache;
use Illuminate\Support\Facades\Route;

(static function () {
    // Meta //

    Route::controller(MetaController::class)->group(static function () {
        Route::get('', 'show');
        Route::get('health', 'health');
    });

    // Catalog //

    Route::prefix('resources')->controller(ExternalResourceController::class)->group(static function () {
        Route::get('', 'search');
        Route::get('facets', 'facets');
    });

    // Content: what the platform discovers (ADR 0031) //

    Route::prefix('content')
        ->controller(ContentController::class)
        ->middleware(['throttle:'.RateLimit::Content->value, PublicCache::class.':60'])
        ->group(static function () {
            Route::get('', 'search');
            Route::get('topics', 'topics');
            Route::get('technologies', 'technologies');
            Route::get('technologies/{technology}', 'technology')->where('technology', '[a-z0-9]+(-[a-z0-9]+)*');
            Route::get('sources', 'sources');
        });

    // Roadmap //

    Route::prefix('roadmap')->controller(RoadmapController::class)->group(static function () {
        Route::get('', 'board');
        Route::post('{item}/votes', 'vote')->middleware('throttle:'.RateLimit::RoadmapVote->value);
        Route::delete('{item}/votes', 'unvote')->middleware('throttle:'.RateLimit::RoadmapVote->value);
    });

    // Agents (MCP, Streamable HTTP) //

    Route::post('mcp', [McpController::class, 'handle'])
        ->middleware([ProtectMcpEndpoint::class, 'throttle:'.RateLimit::Mcp->value])
        ->name('mcp');

    // Tools //

    Route::prefix('tools')->group(static function () {
        Route::prefix('br')->controller(BrLookupController::class)->group(static function () {
            Route::post('cep', 'cep')->middleware('throttle:'.RateLimit::BrLookup->value);
            Route::post('cnpj', 'cnpj')->middleware('throttle:'.RateLimit::BrLookup->value);
        });

        Route::prefix('dns')->controller(DnsController::class)->group(static function () {
            Route::post('lookup', 'lookup')->middleware('throttle:'.RateLimit::DnsLookup->value);
            Route::post('reverse', 'reverse')->middleware('throttle:'.RateLimit::DnsLookup->value);
        });

        Route::prefix('domain')->controller(DomainRdapController::class)->group(static function () {
            Route::post('rdap', 'lookup')->middleware('throttle:'.RateLimit::DomainRdap->value);
        });

        Route::prefix('web')->group(static function () {
            Route::post('inspect', [WebInspectController::class, 'inspect'])->middleware('throttle:'.RateLimit::WebInspect->value);
            Route::post('files', [WebFilesController::class, 'files'])->middleware('throttle:'.RateLimit::SiteFiles->value);
        });

        Route::prefix('tls')->controller(TlsCheckController::class)->group(static function () {
            Route::post('check', 'check')->middleware('throttle:'.RateLimit::TlsCheck->value);
        });
    });
})();
