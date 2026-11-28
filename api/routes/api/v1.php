<?php

use App\Enums\RateLimit;
use App\Http\Controllers\DnsController;
use App\Http\Controllers\MetaController;
use Illuminate\Support\Facades\Route;

(static function () {
    // Meta //

    Route::controller(MetaController::class)->group(static function () {
        Route::get('', 'show');
        Route::get('health', 'health');
    });

    // Tools //

    Route::prefix('tools')->group(static function () {
        Route::prefix('dns')->controller(DnsController::class)->group(static function () {
            Route::post('lookup', 'lookup')->middleware('throttle:'.RateLimit::DnsLookup->value);
        });
    });
})();
