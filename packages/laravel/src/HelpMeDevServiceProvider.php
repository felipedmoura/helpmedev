<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel;

use Illuminate\Support\ServiceProvider;

final class HelpMeDevServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        $this->loadTranslationsFrom(__DIR__.'/../lang', 'helpmedev');

        $this->publishes([
            __DIR__.'/../lang' => $this->app->langPath('vendor/helpmedev'),
        ], 'helpmedev-lang');
    }
}
