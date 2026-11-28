# 0005. A Go service for network tooling; no Java/Python yet

- Status: Accepted
- Date: 2026-11-28

## Context

The first server-side tool, DNS lookup, needs to resolve several record types concurrently with strict
timeouts, against a controlled upstream resolver, and must not leak internal Docker DNS names. Future network
tools (HTTP header inspection, TLS certificate checks, WHOIS) share these needs.

## Decision

- Create `services/netkit`, a Go service built on the standard library (`net`, `net/http`, `log/slog`); the only
  third-party modules are the official OpenTelemetry ones ([ADR 0011](0011-opentelemetry-tracing.md)).
- It resolves against a configured upstream (`NETKIT_DNS_UPSTREAM`, default `1.1.1.1:53`) instead of the
  container resolver, validates hostnames itself (defense in depth), bounds concurrent upstream queries and
  enforces an overall deadline per lookup.
- It runs on the internal `services` network (plus an `egress` network for upstream DNS), requires a shared
  token (`X-Internal-Token`) in production, ships as a static binary on distroless as non-root, read-only.
- Laravel remains the orchestrator: validation, rate limiting, caching, localization and auditing happen there.

## Why Go here

Goroutines and contexts make "N lookups in parallel with one deadline" trivial and cheap; a static binary has a
tiny attack surface and starts instantly. PHP can resolve DNS (`dns_get_record`) but without per-query
timeouts or a configurable upstream, which are the core requirements.

## Why not Java or Python (yet)

No current feature benefits from them. Candidates that might justify one later, each requiring its own ADR:
Python for data/ML-style processing, Java for a library only available on the JVM. Adding a runtime has a
permanent cost (images, CI, security updates, contributor knowledge) that must be paid for by a real feature.

## Consequences

- One more toolchain in CI (gofmt, vet, race tests, govulncheck).
- New network tools go into netkit rather than new services, unless their resource profile differs.
