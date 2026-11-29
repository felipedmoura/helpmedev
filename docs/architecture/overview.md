# Architecture overview

HelpMeDev is a catalog of developer tools. Most tools run entirely in the browser; the few that cannot
(network tools) go through the API, which orchestrates internal services.

```mermaid
flowchart LR
    browser([Browser]) -->|"HTTPS :8080"| web["web-ui<br/>nginx + React SPA"]
    web -->|"/api/* proxy<br/>X-Request-Id"| api["api<br/>Laravel / FrankenPHP"]
    api -->|cache, rate limits, queue| redis[(redis)]
    api -->|curated catalog| postgres[(postgres)]
    migrate["migrate<br/>(one-shot)"] -->|migrations + catalog sync| postgres
    worker["worker<br/>queue:work"] --> redis
    scheduler["scheduler<br/>schedule:work"] --> redis
    api -->|"HTTP/JSON + token"| netkit["netkit<br/>Go"]
    worker -->|health probe| netkit
    netkit -->|"DNS (UDP/TCP 53)"| upstream([Public resolver])

    subgraph edge [edge network]
      web
    end
    subgraph backend [backend network, internal]
      api
      worker
      scheduler
      redis
      postgres
      migrate
    end
    subgraph services [services network, internal]
      netkit
    end
```

## Components

| Component | Tech | Responsibility | Exposed |
|---|---|---|---|
| `web-ui` | React 19, TypeScript, Vite, Tailwind 4; nginx in production | Catalog, search, tool UIs, client-side processing, i18n (en/pt/es/fr). Reverse proxy for `/api`, security headers, edge rate limit. | Yes (only entrypoint) |
| `api` | PHP 8.5, Laravel 13, FrankenPHP | Versioned REST API: validation, per-IP rate limiting, localization, error envelope, caching, orchestration of internal services, audit events. | Via web-ui only (published on :8000 in development) |
| `worker` | same image as `api` | Processes queued jobs (currently the dependency probe). | No |
| `scheduler` | same image as `api` | Dispatches scheduled jobs every minute. | No |
| `netkit` | Go 1.27 (stdlib + OpenTelemetry) | Network tooling: concurrent DNS resolution against a fixed upstream, and SSRF-guarded web inspection ([ADR 0017](../adr/0017-ssrf-guarded-outbound-inspection.md)). | No (internal network) |
| `redis` | Redis 8 (no persistence) | Cache, queue, rate-limit counters, health results. | No |
| `postgres` | PostgreSQL 18 | Curated Resources/Discover catalog ([ADR 0010](../adr/0010-postgresql-for-the-curated-catalog.md)). | No |
| `migrate` | same image as `api`, one-shot | Runs migrations and `resources:sync` before the API starts. | No |
| `jaeger` | Jaeger 2 (profile `observability`) | Trace storage and UI for OpenTelemetry ([ADR 0011](../adr/0011-opentelemetry-tracing.md)). | UI in development only |

There is **no authentication** and **no user data is stored**. PostgreSQL holds only curated content versioned in
Git ([ADR 0010](../adr/0010-postgresql-for-the-curated-catalog.md)).

## Request flows

**Client-side tool (JSON Formatter, Base64, UUID).** The browser downloads the tool's chunk and processes input
locally. No API call involves the input. The footer still polls `GET /api/v1/health` for the status indicator.

**Server-side tool (DNS Lookup).**

1. The form validates the hostname with zod, then `POST /api/v1/tools/dns/lookup` with `Accept-Language`.
2. nginx applies an edge rate limit, sets `X-Request-Id`, proxies to the API.
3. Laravel middleware assigns request context and locale; the `dns-lookup` limiter applies (20/min/IP).
4. `LookupRequest` normalizes and validates (`PublicHostname` rejects IPs, single labels and internal suffixes).
5. `DnsController` → `LookupData::fromRequest` → `DnsLookupService`: cache hit, or `NetkitClient` call
   (5 s timeout, 1 s connect timeout, no retries) → `LookupResult::fromNetkit` validates the contract.
6. `DnsLookupPerformed` is dispatched (types, cached flag, duration — never the hostname) and audited.
7. `LookupResultResource` returns the JSON with `Cache-Control: no-store`.
8. Failures map to the error envelope: 422 validation, 429 rate limit, 503 netkit unavailable.

**Catalog (Resources / Discover).** `GET /api/v1/resources` with section, kind, tag, `q` and page parameters →
`SearchRequest` → `SearchData` → `ExternalResourceService::search()` (scopes from `ExternalResourceBuilder`) →
paginated `ExternalResourceResource` collection, localized by `Accept-Language`. Content changes only through
`api/database/data/resources.json` and `php artisan resources:sync` (run by the `migrate` service).

**Tracing (opt-in).** With `OTEL_ENABLED=true`, the API opens a server span per request (continuing an incoming
`traceparent`), a client span per netkit call (propagating `traceparent`), and netkit a server span plus one span
per resolved record type. Spans carry the request id but no user input; see ADR 0011.

**Health.** `scheduler` → `ProbeDependenciesJob` on the queue → `worker` pings netkit, stores results and a
heartbeat in Redis → `GET /api/v1/health` reads them ([ADR 0009](../adr/0009-observability-and-health.md)).

## Security model

- Public endpoints are anonymous; abuse control = nginx edge limit (10 r/s, burst 20) + per-endpoint Laravel
  limits keyed by real client IP (trusted proxies are private ranges only) + body limits
  (64 KB nginx/Caddy, 4 KB netkit) + timeouts at every hop.
- No arbitrary code execution: tools operate on data only; the API never evaluates user input.
- Internal services are on internal Docker networks; netkit additionally requires `X-Internal-Token` in
  production and resolves only public hostnames through a fixed upstream (no internal name disclosure / SSRF).
- Containers run as non-root with `cap_drop: ALL`, `no-new-privileges` and, in production, read-only root
  filesystems.
- Browser: strict CSP (`default-src 'self'`, no inline scripts), `X-Frame-Options: DENY`,
  `Referrer-Policy: no-referrer`; React escapes all output (no `dangerouslySetInnerHTML`).
- CSRF does not apply: the API is stateless, uses no cookies and accepts no credentials. CORS is an explicit
  allow-list (empty by default: same-origin deployment).
- Secrets come from the environment; production refuses to start without them.

See [SECURITY.md](../../SECURITY.md) for reporting vulnerabilities.
