// Package telemetry configures OpenTelemetry tracing for netkit.
package telemetry

import (
	"context"

	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/exporters/otlp/otlptrace/otlptracehttp"
	"go.opentelemetry.io/otel/propagation"
	"go.opentelemetry.io/otel/sdk/resource"
	sdktrace "go.opentelemetry.io/otel/sdk/trace"

	"helpmedev/netkit/internal/config"
)

// ServiceName identifies netkit in traces.
const ServiceName = "netkit"

// AttributeRequestID links spans to the API's request id (also present in logs).
const AttributeRequestID = attribute.Key("helpmedev.request_id")

// Setup installs the W3C trace-context propagator (always, so incoming context is
// honored) and, when enabled, an OTLP/HTTP exporter. The returned function flushes
// pending spans on shutdown.
func Setup(ctx context.Context, cfg config.Telemetry, env string) (func(context.Context) error, error) {
	otel.SetTextMapPropagator(propagation.TraceContext{})

	if !cfg.Enabled {
		return func(context.Context) error { return nil }, nil
	}

	exporter, err := otlptracehttp.New(ctx, otlptracehttp.WithEndpointURL(cfg.Endpoint+"/v1/traces"))
	if err != nil {
		return nil, err
	}

	provider := sdktrace.NewTracerProvider(
		sdktrace.WithBatcher(exporter),
		sdktrace.WithSampler(sdktrace.ParentBased(sdktrace.TraceIDRatioBased(cfg.SampleRatio))),
		// Minimal resource on purpose: no host or process details.
		sdktrace.WithResource(resource.NewSchemaless(
			attribute.String("service.name", ServiceName),
			attribute.String("deployment.environment.name", env),
		)),
	)
	otel.SetTracerProvider(provider)

	return provider.Shutdown, nil
}
