# 0006. No relational database yet; Redis for cache, queue and rate limits

- Status: Partially superseded by [0010](0010-postgresql-for-the-curated-catalog.md) (Redis decisions still apply)
- Date: 2026-11-28

## Context

The platform has no accounts and must not store user input. The current features need: rate-limit counters,
a short-lived cache for DNS answers, a queue for background jobs and a place for health probe results.

## Decision

- **No PostgreSQL** for now. Nothing requires durable, relational data.
- **Redis** (non-persistent: no RDB/AOF) backs the cache, the queue (`QUEUE_CONNECTION=redis`) and rate limits.
  Losing it on restart only drops caches and pending health probes.
- Failed jobs are not stored (`QUEUE_FAILED_DRIVER=null`); they are logged by `QueueLogsListener`.
- Laravel Horizon is not installed: one queue with a single periodic job does not justify its dashboard and
  additional surface.

## When to revisit

Introduce PostgreSQL (with migrations, Models, Repositories as described in `docs/ai/ARCHITECTURE.md`) when a
feature needs durable data: e.g. a curated "Discover" catalog edited by maintainers, or persisted
anonymous usage statistics. Add Horizon if queues multiply.

## Consequences

- No migrations to run; the stack starts with zero state.
- Redis is a critical dependency: if it is down, `/api/v1/health` returns 503.
