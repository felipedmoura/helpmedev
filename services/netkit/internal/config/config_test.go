package config

import (
	"strings"
	"testing"
	"time"
)

func env(values map[string]string) func(string) string {
	return func(key string) string { return values[key] }
}

func TestLoadDefaults(t *testing.T) {
	cfg, err := Load(env(nil))
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if cfg.Addr != ":8080" || cfg.DNSUpstream != "1.1.1.1:53" || cfg.LookupTimeout != 3*time.Second || cfg.MaxInFlight != 64 {
		t.Fatalf("unexpected defaults: %+v", cfg)
	}
	if cfg.Production() {
		t.Fatal("default environment must be development")
	}
	if !cfg.FetchEnabled || cfg.FetchMaxBytes != 5<<20 {
		t.Fatalf("unexpected fetch defaults: %+v", cfg)
	}
	if cfg.Telemetry != (Telemetry{Enabled: false, Endpoint: "http://jaeger:4318", SampleRatio: 1}) {
		t.Fatalf("unexpected telemetry defaults: %+v", cfg.Telemetry)
	}
}

func TestLoadRejectsInvalidValues(t *testing.T) {
	cases := map[string]map[string]string{
		"production without token": {"NETKIT_ENV": "production"},
		"production short token":   {"NETKIT_ENV": "production", "NETKIT_TOKEN": "short"},
		"unknown env":              {"NETKIT_ENV": "staging"},
		"upstream without port":    {"NETKIT_DNS_UPSTREAM": "1.1.1.1"},
		"bad timeout":              {"NETKIT_LOOKUP_TIMEOUT": "soon"},
		"timeout too long":         {"NETKIT_LOOKUP_TIMEOUT": "1m"},
		"zero in flight":           {"NETKIT_MAX_IN_FLIGHT": "0"},
		"bad log level":            {"NETKIT_LOG_LEVEL": "loud"},
		"bad fetch flag":           {"NETKIT_FETCH_ENABLED": "maybe"},
		"fetch cap too small":      {"NETKIT_FETCH_MAX_BYTES": "10"},
		"fetch cap too large":      {"NETKIT_FETCH_MAX_BYTES": "999999999"},
		"bad telemetry flag":       {"OTEL_ENABLED": "maybe"},
		"ratio out of range":       {"OTEL_TRACES_SAMPLER_RATIO": "1.5"},
		"relative endpoint":        {"OTEL_ENABLED": "true", "OTEL_EXPORTER_OTLP_ENDPOINT": "jaeger:4318"},
	}

	for name, values := range cases {
		t.Run(name, func(t *testing.T) {
			if _, err := Load(env(values)); err == nil {
				t.Fatal("expected an error")
			}
		})
	}
}

func TestLoadProductionWithToken(t *testing.T) {
	cfg, err := Load(env(map[string]string{"NETKIT_ENV": "production", "NETKIT_TOKEN": strings.Repeat("x", 32)}))
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !cfg.Production() {
		t.Fatal("expected production")
	}
}
