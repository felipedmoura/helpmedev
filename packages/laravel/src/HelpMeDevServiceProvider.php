<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel;

use HelpMeDev\Laravel\Network\HelpMeDevClient;
use Illuminate\Contracts\Translation\Translator;
use Illuminate\Http\Client\Factory as Http;
use Illuminate\Support\ServiceProvider;

final class HelpMeDevServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->mergeConfigFrom(__DIR__.'/../config/helpmedev.php', 'helpmedev');

        $this->app->singleton(HelpMeDevClient::class, fn ($app): HelpMeDevClient => new HelpMeDevClient(
            $app->make(Http::class),
            $app->make(Translator::class),
            $app['config']->get('helpmedev.base_url'),
            (float) $app['config']->get('helpmedev.timeout'),
        ));
    }

    public function boot(): void
    {
        $this->loadTranslationsFrom(__DIR__.'/../lang', 'helpmedev');

        $this->publishes([
            __DIR__.'/../lang' => $this->app->langPath('vendor/helpmedev'),
        ], 'helpmedev-lang');

        $this->publishes([
            __DIR__.'/../config/helpmedev.php' => $this->app->configPath('helpmedev.php'),
        ], 'helpmedev-config');
    }
}
