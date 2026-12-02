# Architecture overview

HelpMeDev is a catalog of developer tools. Most tools run entirely in the browser; the few that cannot
(DNS, email-authentication, HTTP inspection, TLS certificate checks, site files and domain registration lookups) go through the API, which orchestrates
internal services. The same pure logic is also published as `@helpmedev/core` and a CLI
([ADR 0018](../adr/0018-core-package-and-cli.md)).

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
    netkit -->|"HTTPS, public IPs only"| internet([Public sites and RDAP registries])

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
| `worker` | same image as `api` | Processes queued jobs: the dependency probe (`default` queue) and content ingestion (`ingestion` queue, [ADR 0031](../adr/0031-automated-content-ingestion.md)). | No |
| `scheduler` | same image as `api` | Dispatches scheduled jobs: the probe every minute, due content sources every five minutes, retention daily. | No |
| `netkit` | Go 1.27 (stdlib + OpenTelemetry) | Network tooling: concurrent DNS resolution against a fixed upstream, and SSRF-guarded web inspection ([ADR 0017](../adr/0017-ssrf-guarded-outbound-inspection.md)). | No (internal network) |
| `redis` | Redis 8 (no persistence) | Cache, queue, rate-limit counters, health results. | No |
| `postgres` | PostgreSQL 18 | Curated Resources/Discover catalog ([ADR 0010](../adr/0010-postgresql-for-the-curated-catalog.md)). | No |
| `migrate` | same image as `api`, one-shot | Runs migrations, `resources:sync`, `roadmap:sync` and `content:sources-sync` before the API starts. | No |
| `otel-collector` | OpenTelemetry Collector (profile `observability`) | Receives traces from the API and netkit, forwards them to Jaeger and derives metrics from spans ([ADR 0028](../adr/0028-agent-observability.md)). | No |
| `prometheus`, `grafana` | Prometheus, Grafana (profile `observability`) | Store the span metrics and show the "Agents / MCP tool calls" dashboard. | Grafana in development only (loopback) |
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

**Web inspection and domain registration (HTTP inspector, Domain lookup).** `POST /api/v1/tools/web/inspect`
(`url`) or `/tools/domain/rdap` (`hostname`) → validation (`PublicUrl` / `PublicHostname`) → service → `NetkitClient`
(15 s timeout) → netkit. netkit resolves the host itself, refuses every non-public address at dial time and on every
redirect, never reads response bodies (inspection) or contact entities (RDAP), and reports fetch failures per hop.
Results are not stored; RDAP answers are cached for `RDAP_CACHE_TTL`. Audit events carry counts and outcomes, never
URLs, domains or headers ([ADR 0017](../adr/0017-ssrf-guarded-outbound-inspection.md)).

**TLS check and site files.** `POST /api/v1/tools/tls/check` (`hostname`, optional `port`) and `/tools/web/files` (`url`)
follow the same path (`PublicHostname` / `PublicUrl` → service → `NetkitClient` → netkit, own rate limits). netkit opens
TLS connections only to public addresses on TLS-on-connect ports (the default handshake plus one per protocol version,
nothing sent afterwards), or requests five fixed paths of the site's own origin and returns bounded text. Neither result
is stored, and audit events carry counts and flags only ([ADR 0035](../adr/0035-tls-and-site-inspection.md)). The
certificate tools (decoder, CSR, chain, key matcher, ASN.1) never reach the API: they parse and verify in the browser
([ADR 0034](../adr/0034-certificate-tools-in-the-browser.md)).

**CEP and CNPJ lookups.** `POST /api/v1/tools/br/cep` (`cep`) or `/tools/br/cnpj` (`cnpj`) → validation (`Cep` /
`Cnpj`, alphanumeric CNPJ included) → `BrLookupService` (cache: CEP 7 days, CNPJ 1 day) → `NetkitClient` → netkit
`internal/brasilapi`, which calls BrasilAPI over the same public-only dialer. The number is disclosed to BrasilAPI;
audit events carry only outcome and cached flag ([ADR 0021](../adr/0021-public-brazilian-records-through-brasilapi.md)).

**Agents (WebMCP and MCP).** One catalog in `web-ui/src/features/Agents/` describes the local tools and 6 network
tools (schemas, annotations, examples, call envelope). In the browser, `WebMcpBridge` lazily registers them with
`document.modelContext`; network tools only after the person allows them on `/agents`, and then through the same REST
routes as the pages. `@helpmedev/core` serves the local tools over MCP stdio. `POST /api/v1/mcp` (stateless,
2026-07-28 plus legacy `initialize`) → `ProtectMcpEndpoint` (Origin, optional `MCP_TOKEN`) → `JsonRpcMessage`
(routing headers) → `McpServerService` → `McpTool` (the REST FormRequest, Service and Resource, consuming the REST
route's rate-limit counter) → `McpToolCalled` audited with tool, outcome and duration
([ADR 0022](../adr/0022-agent-tools-webmcp-and-mcp.md)).

**Build-time SEO and offline.** `vite build` prerenders one HTML file per route (title, description, JSON-LD) and
writes `sw.js`, `sitemap.xml`, `robots.txt`, `llms.txt` and `agent-tools.json` ([ADR 0014](../adr/0014-build-time-seo-prerender.md),
[ADR 0015](../adr/0015-offline-first-service-worker.md)). The service worker never touches `/api/`.

**Roadmap.** `GET /api/v1/roadmap` returns the curated items with vote counts; `POST|DELETE /roadmap/{slug}/votes` adds or removes
a vote (idempotent, rate limited). The browser sends a random id and the API stores only an HMAC of it
([ADR 0020](../adr/0020-roadmap-board-and-anonymous-votes.md)). Ideas arrive through GitHub Issues, not through the API.

**Catalog (Resources / Discover).** `GET /api/v1/resources` with section, kind, tag, `q` and page parameters →
`SearchRequest` → `SearchData` → `ExternalResourceService::search()` (scopes from `ExternalResourceBuilder`) →
paginated `ExternalResourceResource` collection, localized by `Accept-Language`. Content changes only through
`api/database/data/resources.json` and `php artisan resources:sync` (run by the `migrate` service).

**Content ingestion (discover, don't curate).** `scheduler` → `DispatchDueSourcesJob` queues one unique `IngestSourceJob`
per due source on the `ingestion` queue → `worker` → `IngestionService::run` → the source's `Connector` asks through
`SourceHttp` (per-host budget, retries, backoff, conditional requests) → `NetkitClient::fetch` → netkit `POST /v1/fetch`
(https on 443, allow-listed hosts, public addresses only, bounded size and type; the only container with egress) → the
source. Each item then goes through validate → normalize (HTML to text) → deduplicate (source id, canonical URL, title,
similarity) → classify (taxonomy rules, evidence kept) → enrich (optional hook, off by default) → score → publication
policy (published, quarantined, rejected or archived) → persist. The run's counters and the source's health, cursor and
next attempt are stored in one transaction, and a failing source backs off on its own without affecting the others.
Operators read `content:status` (computed from those tables); see
[ADR 0031](../adr/0031-automated-content-ingestion.md), [ADR 0032](../adr/0032-netkit-allow-listed-fetch.md).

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
  production and resolves DNS only through a fixed upstream (no internal name disclosure). Its outbound web requests
  (inspector, TLS check, site files, RDAP) are SSRF-guarded: public addresses only, checked at connection time and on every redirect, on
  ports 80/443/8080/8443, with bounded time, headers and bodies ([ADR 0017](../adr/0017-ssrf-guarded-outbound-inspection.md)).
- Containers run as non-root with `cap_drop: ALL`, `no-new-privileges` and, in production, read-only root
  filesystems.
- Content ingestion treats every external field as untrusted: HTML is reduced to text, URLs are canonicalized and refused unless public http(s), XML entity declarations are refused, netkit enforces the host allow-list and size cap, and optional credentials (`GITHUB_TOKEN`, `STACK_EXCHANGE_KEY`) stay on the server, go only to their own host and are never logged ([ADR 0031](../adr/0031-automated-content-ingestion.md)).
- Tool input is stored only if the user turns on the opt-in input history (off by default, this browser only, bounded,
  never for credential tools; [ADR 0019](../adr/0019-opt-in-input-history.md)).
- Local-first: tools marked `Client` never call the API; `web-ui/e2e/privacy.spec.ts` enforces it. Shared links keep
  state in the URL fragment, which is never sent to a server ([ADR 0013](../adr/0013-shareable-tool-state-in-the-url-fragment.md)).
- Browser: strict CSP (`default-src 'self'`, no inline scripts; `connect-src` also allows `https://api.anthropic.com` for the
  optional bring-your-own-key AI features, [ADR 0025](../adr/0025-ai-features-with-the-users-own-key.md)), `X-Frame-Options: DENY`,
  `Referrer-Policy: no-referrer`; React escapes all output (no `dangerouslySetInnerHTML`).
- Agents: every tool is read-only; browser agents get server tools only with the person's permission; network
  results are flagged as untrusted content; the MCP endpoint validates `Origin` and keeps no session
  ([ADR 0022](../adr/0022-agent-tools-webmcp-and-mcp.md)).
- CSRF does not apply: the API is stateless, uses no cookies and accepts no credentials. CORS is an explicit
  allow-list (empty by default: same-origin deployment).
- Secrets come from the environment; production refuses to start without them.

See [SECURITY.md](../../SECURITY.md) for reporting vulnerabilities.
