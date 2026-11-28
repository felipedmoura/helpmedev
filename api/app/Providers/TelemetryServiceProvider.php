<?php

namespace App\Providers;

use App\Telemetry\Tracing;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\ServiceProvider;
use OpenTelemetry\API\Common\Time\Clock;
use OpenTelemetry\API\Trace\NoopTracerProvider;
use OpenTelemetry\API\Trace\TracerProviderInterface;
use OpenTelemetry\Contrib\Otlp\ContentTypes;
use OpenTelemetry\Contrib\Otlp\OtlpHttpTransportFactory;
use OpenTelemetry\Contrib\Otlp\SpanExporter;
use OpenTelemetry\SDK\Common\Attribute\Attributes;
use OpenTelemetry\SDK\Resource\ResourceInfo;
use OpenTelemetry\SDK\Trace\Sampler\ParentBased;
use OpenTelemetry\SDK\Trace\Sampler\TraceIdRatioBasedSampler;
use OpenTelemetry\SDK\Trace\SpanProcessor\BatchSpanProcessor;
use OpenTelemetry\SDK\Trace\TracerProvider;
use OpenTelemetry\SemConv\Attributes\ServiceAttributes;
use OpenTelemetry\SemConv\Incubating\Attributes\DeploymentIncubatingAttributes;

/**
 * Builds the TracerProvider from config/telemetry.php. The resource carries only
 * service name, version and environment (no host or process details).
 */
final class TelemetryServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(TracerProviderInterface::class, function (): TracerProviderInterface {
            if (!config('telemetry.enabled')) {
                return new NoopTracerProvider;
            }

            $transport = (new OtlpHttpTransportFactory)->create(
                endpoint: config('telemetry.endpoint').'/v1/traces',
                contentType: ContentTypes::PROTOBUF,
                timeout: (float) config('telemetry.export_timeout'),
                maxRetries: 1,
            );

            return new TracerProvider(
                spanProcessors: new BatchSpanProcessor(new SpanExporter($transport), Clock::getDefault()),
                sampler: new ParentBased(new TraceIdRatioBasedSampler((float) config('telemetry.sample_ratio'))),
                resource: ResourceInfo::create(Attributes::create([
                    ServiceAttributes::SERVICE_NAME => (string) config('telemetry.service_name'),
                    ServiceAttributes::SERVICE_VERSION => (string) config('helpmedev.version'),
                    DeploymentIncubatingAttributes::DEPLOYMENT_ENVIRONMENT_NAME => (string) config('app.env'),
                ])),
            );
        });

        $this->app->singleton(Tracing::class, fn (): Tracing => new Tracing(
            $this->app->make(TracerProviderInterface::class)->getTracer('helpmedev-api'),
        ));
    }

    public function boot(): void
    {
        if (!config('telemetry.enabled')) {
            return;
        }

        // HTTP: export after the response is sent. Workers: export after each job.
        $this->app->terminating(function (): void {
            $this->provider()?->shutdown();
        });

        Queue::after(function (): void {
            $this->provider()?->forceFlush();
        });
    }

    private function provider(): ?TracerProvider
    {
        // Typed explicitly: static analysis resolves the binding with telemetry disabled.
        /** @var TracerProviderInterface $provider */
        $provider = $this->app->make(TracerProviderInterface::class);

        return $provider instanceof TracerProvider ? $provider : null;
    }
}
