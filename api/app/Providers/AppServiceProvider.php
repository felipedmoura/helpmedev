<?php

namespace App\Providers;

use App\Enums\RateLimit;
use App\Services\Content\Pipeline\Classifier;
use App\Services\Content\Pipeline\Enricher;
use App\Services\Content\Pipeline\NullEnricher;
use App\Services\Content\Taxonomy;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

final class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // Rule data kept in Git; parsed and validated once per process.
        $this->app->singleton(Taxonomy::class, static fn (): Taxonomy => Taxonomy::fromFile(database_path('data/taxonomy.json')));
        // Compiles the phrase patterns once per process.
        $this->app->singleton(Classifier::class);
        // Enrichment is optional (ADR 0031): the default adds nothing and needs no provider.
        $this->app->bind(Enricher::class, NullEnricher::class);
    }

    public function boot(): void
    {
        $this->bootRateLimiters();
    }

    /**
     * Anonymous API: limits are keyed by client IP (resolved through trusted proxies).
     */
    private function bootRateLimiters(): void
    {
        RateLimiter::for(RateLimit::Api->value, static fn (Request $request): Limit => Limit::perMinute(
            (int) config('helpmedev.rate_limits.api'),
        )->by((string) $request->ip()));

        RateLimiter::for(RateLimit::WebInspect->value, static fn (Request $request): Limit => Limit::perMinute(
            (int) config('helpmedev.rate_limits.web_inspect'),
        )->by((string) $request->ip()));

        RateLimiter::for(RateLimit::TlsCheck->value, static fn (Request $request): Limit => Limit::perMinute(
            (int) config('helpmedev.rate_limits.tls_check'),
        )->by((string) $request->ip()));

        RateLimiter::for(RateLimit::SiteFiles->value, static fn (Request $request): Limit => Limit::perMinute(
            (int) config('helpmedev.rate_limits.site_files'),
        )->by((string) $request->ip()));

        RateLimiter::for(RateLimit::RoadmapVote->value, static fn (Request $request): Limit => Limit::perMinute(
            (int) config('helpmedev.rate_limits.roadmap_vote'),
        )->by((string) $request->ip()));

        RateLimiter::for(RateLimit::DomainRdap->value, static fn (Request $request): Limit => Limit::perMinute(
            (int) config('helpmedev.rate_limits.domain_rdap'),
        )->by((string) $request->ip()));

        RateLimiter::for(RateLimit::BrLookup->value, static fn (Request $request): Limit => Limit::perMinute(
            (int) config('helpmedev.rate_limits.br_lookup'),
        )->by((string) $request->ip()));

        RateLimiter::for(RateLimit::Mcp->value, static fn (Request $request): Limit => Limit::perMinute(
            (int) config('helpmedev.rate_limits.mcp'),
        )->by((string) $request->ip()));

        RateLimiter::for(RateLimit::Content->value, static fn (Request $request): Limit => Limit::perMinute(
            (int) config('helpmedev.rate_limits.content'),
        )->by((string) $request->ip()));

        RateLimiter::for(RateLimit::DnsLookup->value, static fn (Request $request): Limit => Limit::perMinute(
            (int) config('helpmedev.rate_limits.dns_lookup'),
        )->by((string) $request->ip()));
    }
}
