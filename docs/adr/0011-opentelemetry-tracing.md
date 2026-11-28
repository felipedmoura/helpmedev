# 0011. Distributed tracing with OpenTelemetry

- Status: Accepted (extends [ADR 0009](0009-observability-and-health.md))
- Date: 2026-11-29

## Context

Request ids already correlate logs across nginx, the API, queued jobs and netkit. They do not show *where time
goes* inside a request or across services. Tracing must not compromise the privacy promise: no tool input, no
client IPs.

## Decision

- **OpenTelemetry** in both runtimes, exporting **OTLP/HTTP**:
  - API (PHP): `open-telemetry/sdk` + `open-telemetry/exporter-otlp`, wired explicitly in
    `TelemetryServiceProvider` (no auto-instrumentation extension, no SPI autoload).
  - netkit (Go): `go.opentelemetry.io/otel` SDK and `otelhttp`. These are netkit's first third-party modules,
    accepted because they are the official, vendor-neutral implementation.
- **Disabled by default** (`OTEL_ENABLED=false` → no-op tracer, zero export). `make observability` starts the
  stack with tracing on and **Jaeger** (Compose profile `observability`, internal `telemetry` network, UI on
  :16686 in development). Any OTLP-compatible backend can replace Jaeger via `OTEL_EXPORTER_OTLP_ENDPOINT`.
- **W3C Trace Context** propagation: the API continues an incoming `traceparent`, injects it into netkit calls;
  netkit continues it. The queued health probe starts its own root trace.
- **Request ids are reused, not replaced**: every server span carries `helpmedev.request_id`; the API adds
  `trace_id` to the log Context, so logs ↔ traces work in both directions.
- **What spans contain**: HTTP method, route template, status, scheme, peer service; DNS record types and
  per-type outcome. **Never**: query strings, bodies, headers, client IPs, user agents, queried hostnames.
  The resource contains only service name, version and environment (no host/process detectors).
- Sampling: parent-based, ratio from `OTEL_TRACES_SAMPLER_RATIO` (default 1.0 — lower it under load).
- Liveness probes (`/up`, `/healthz`) are not traced.

## Alternatives considered

- **OpenTelemetry Collector in front of Jaeger**: useful for routing, filtering and multiple backends; not needed
  for one backend. Can be inserted later without code changes (same OTLP endpoint variable).
- **ext-opentelemetry auto-instrumentation for PHP**: broader coverage, but adds a compiled extension and records
  more than we want by default (e.g. full URLs). Manual spans keep the privacy contract explicit and testable.
- **Browser tracing**: would require sending user-side telemetry; rejected for privacy.

## Consequences

- Traces are ephemeral in the development Jaeger (in-memory storage).
- Exports happen after the response (PHP `terminating`) or in the background (Go batcher, PHP after each job),
  with a 2 s export timeout, so a slow or absent collector does not slow requests.
