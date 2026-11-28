package telemetry

import (
	"context"
	"testing"

	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/propagation"

	"helpmedev/netkit/internal/config"
)

func TestSetupDisabledInstallsPropagatorOnly(t *testing.T) {
	shutdown, err := Setup(context.Background(), config.Telemetry{Enabled: false}, "development")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if err := shutdown(context.Background()); err != nil {
		t.Fatalf("shutdown: %v", err)
	}
	if _, ok := otel.GetTextMapPropagator().(propagation.TraceContext); !ok {
		t.Fatalf("expected the W3C trace-context propagator, got %T", otel.GetTextMapPropagator())
	}
}

func TestSetupEnabledBuildsAnExporter(t *testing.T) {
	shutdown, err := Setup(context.Background(), config.Telemetry{Enabled: true, Endpoint: "http://127.0.0.1:1", SampleRatio: 1}, "development")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	// Nothing was recorded, so shutdown must not try to reach the (absent) collector.
	if err := shutdown(context.Background()); err != nil {
		t.Fatalf("shutdown: %v", err)
	}
}
