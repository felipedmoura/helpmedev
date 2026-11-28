# 0009. Structured logs, request ids and an asynchronous health probe

- Status: Accepted
- Date: 2026-11-28

## Context

Operators need to correlate a user-visible error with logs across nginx, the API, queued jobs and netkit,
without logging user data. Health checks must not become an amplification vector.

## Decision

- **JSON logs to stderr** from every service (Monolog `JsonFormatter`, Go `slog`); retention belongs to the runtime.
- **Request ids**: nginx generates `X-Request-Id`; the API accepts safe incoming ids (or generates a UUIDv7),
  stores it in Laravel `Context` (attached to every log line and propagated to queued jobs), forwards it to
  netkit and returns it in responses and error bodies.
- **What is logged**: one line per request (method, route, status, duration — no IP, query string or body);
  audit actions from the central `LogAction` enum via `AuditLogService`; warnings for integration failures.
- **Health**:
  - Liveness: `GET /up` (API), `GET /healthz` (netkit, web-ui) — no dependency checks; used by Docker.
  - Readiness: `GET /api/v1/health` reads cached results only. `ProbeDependenciesJob` runs every minute via the
    scheduler *through the queue*, pings netkit, stores results and a heartbeat. A stale heartbeat therefore
    reveals a stopped scheduler or worker. Status transitions dispatch `DependencyStatusChanged`, which is audited.

## Consequences

- No remote error tracking or metrics backend yet. Tracing was added in [ADR 0011](0011-opentelemetry-tracing.md),
  reusing the request id.
- Up to one minute after start-up, readiness reports `degraded` until the first probe completes.
