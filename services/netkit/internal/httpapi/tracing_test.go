package httpapi

import (
	"net/http"
	"testing"

	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/propagation"
	sdktrace "go.opentelemetry.io/otel/sdk/trace"
	"go.opentelemetry.io/otel/sdk/trace/tracetest"
)

func TestLookupContinuesTheCallersTrace(t *testing.T) {
	recorder := tracetest.NewSpanRecorder()
	provider := sdktrace.NewTracerProvider(sdktrace.WithSpanProcessor(recorder))
	otel.SetTracerProvider(provider)
	otel.SetTextMapPropagator(propagation.TraceContext{})
	t.Cleanup(func() { _ = provider.Shutdown(t.Context()) })

	const traceID = "4bf92f3577b34da6a3ce929d0e0e4736"
	rec := do(t, newTestHandler(&stubLookuper{}, ""), http.MethodPost, "/v1/dns/lookup", `{"hostname":"example.com","types":["TXT"]}`, map[string]string{
		"traceparent":   "00-" + traceID + "-00f067aa0ba902b7-01",
		requestIDHeader: "api-request-1234",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}

	var server sdktrace.ReadOnlySpan
	for _, span := range recorder.Ended() {
		if span.Name() == "POST /v1/dns/lookup" {
			server = span
		}
	}
	if server == nil {
		t.Fatalf("server span not recorded; got %d spans", len(recorder.Ended()))
	}
	if got := server.SpanContext().TraceID().String(); got != traceID {
		t.Fatalf("trace not continued: %s", got)
	}

	attributes := map[string]string{}
	for _, kv := range server.Attributes() {
		attributes[string(kv.Key)] = kv.Value.Emit()
	}
	if attributes["helpmedev.request_id"] != "api-request-1234" {
		t.Fatalf("request id missing: %v", attributes)
	}

	resolved := false
	for _, span := range recorder.Ended() {
		if span.Name() == "dns.resolve TXT" && span.Parent().SpanID() == server.SpanContext().SpanID() {
			resolved = true
			for _, kv := range span.Attributes() {
				if kv.Value.Emit() == "example.com" {
					t.Fatalf("hostname must not be recorded: %v", kv)
				}
			}
		}
	}
	if !resolved {
		t.Fatal("expected a dns.resolve TXT child span")
	}
}

func TestHealthIsNotTraced(t *testing.T) {
	recorder := tracetest.NewSpanRecorder()
	provider := sdktrace.NewTracerProvider(sdktrace.WithSpanProcessor(recorder))
	otel.SetTracerProvider(provider)
	t.Cleanup(func() { _ = provider.Shutdown(t.Context()) })

	do(t, newTestHandler(&stubLookuper{}, ""), http.MethodGet, "/healthz", "", nil)

	if n := len(recorder.Ended()); n != 0 {
		t.Fatalf("expected no spans for /healthz, got %d", n)
	}
}
