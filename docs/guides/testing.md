# Testing

| Layer | Tooling | Location | Command |
|---|---|---|---|
| API unit + feature | Pest 5 (PHPUnit 12) | `api/tests/{Unit,Feature}` | `make test-api` |
| API static analysis | PHPStan + Larastan (level 8) | `api/phpstan.neon` | `make lint-api` |
| API formatting | Pint (Laravel preset) | `api/pint.json` | `make lint-api` / `make format` |
| Web unit + component | Vitest 5, Testing Library, jsdom | `web-ui/**/*.test.ts(x)` | `make test-web` |
| Web static checks | ESLint (strict type-checked), Prettier, `tsc -b` | `web-ui/eslint.config.js` | `make lint-web` |
| netkit | `go test` (+ `-race` in CI), `go vet`, `gofmt`, govulncheck (CI) | `services/netkit/**/_test.go` | `make test-netkit` |
| Core package + CLI | `node --test` against the built bundle, plus a TypeScript consumer check | `packages/core/test` | `make core` |
| End-to-end | Playwright (Chromium) against the real stack | `web-ui/e2e/smoke.spec.ts` | `make e2e` |
| Privacy guard | Playwright: every local tool is visited and any API call or third-party request fails the test | `web-ui/e2e/privacy.spec.ts` | `make e2e` |
| Accessibility | axe-core (WCAG 2.0–2.2 A/AA) via Playwright, light + dark | `web-ui/e2e/a11y.spec.ts` | `make e2e` |

## What is covered

- **API**: response contracts (exact JSON), validation and localized messages in several locales, hostname rule
  (accepted/rejected tables), caching, rate limiting, error envelope for 404/405/422/429/503, request-id handling,
  CORS allow-list, health states (unknown, up, degraded, stale heartbeat, cache down), event dispatch and audit
  listeners, translation key parity across `en/pt/es/fr`. External calls use `Http::fake()` with
  `preventStrayRequests()`.
- **Pure logic with published test vectors**: RFC 6238 TOTP, RFC 1321 MD5, RFC 4231 HMAC, CRC16 of the BR Code,
  FEBRABAN boleto digits (fixtures built by an independent implementation), Easter dates, CIDR and IPv6 compression.
- **Roadmap**: board ordering and localization, once-per-voter votes and undo, hashed voter ids and audit events without
  identifiers, shipped items refusing votes, rate limiting, the sync command (create/update/delete, votes kept, validation
  rejecting bad files) and the shipped `roadmap.json` itself (Pest); board UI, optimistic votes with rollback, topic
  filter and voter-id handling (Vitest). The page is also in the a11y sweep.
- **Agents** ([ADR 0022](../adr/0022-agent-tools-webmcp-and-mcp.md)): every agent tool has a unique name, a registered
  web tool, a description and examples that must succeed; the schema validator (pointers, defaults, unions, prototype
  keys); WebMCP registration, execution, page tools, opt-in server tools and unregistration through a fake
  `document.modelContext` (Vitest); the stdio MCP server in both protocol eras and the `call` CLI (`node --test` in
  `packages/core`); the HTTP MCP endpoint: discovery, legacy handshake, tool calls matching the REST contract,
  validation errors, shared rate limits, routing headers, origins, token and audit (Pest); and an end-to-end WebMCP
  call plus `/llms.txt`, `/agent-tools.json` and `/api/v1/mcp` against the running stack (Playwright).
- **Content ingestion** ([ADR 0031](../adr/0031-automated-content-ingestion.md)): connectors run against **recorded real
  responses** (`api/tests/Fixtures/Content/`, trimmed from the live APIs) through the real `SourceHttp`, `NetkitClient`
  and a faked netkit. A **contract test** is a dataset over every connector (`connectorCases()`): valid items with unique
  ids and public URLs, config rules that accept the config and hosts it declares, requests that stay on those hosts,
  nothing but `InvalidPayload` on garbage. Also covered: RSS entity-expansion refusal, `SourceHttp` retries, backoff
  and error mapping, each pipeline stage (sanitization of hostile HTML, URL canonicalization, deduplication including
  reworded titles, classification determinism and evidence, scoring, publication policy), the engine end to end (health
  transitions and doubling waits, 304s, quota, one failing source leaving others untouched, an exception never reaching
  the caller and never leaking into the stored run), source sync (idempotent on the shipped file, runtime state
  untouched), retention, review, jobs and their schedule, the operations report numbers, the CLI and the audit and span
  contents (counters and codes, never URLs or titles). Netkit's fetch is tested in Go against local TLS servers (host
  allow-list, redirects, private addresses, size and content-type caps). Helpers in `api/tests/Pest.php`:
  `runConnector`, `fakeSources`, `rssXml`, `rssSource`, `normalizedItem`.
- **Learn, technologies and search beyond tools**: the taxonomy-backed technology endpoints (list, relations from the
  taxonomy and co-occurrence in published items), the Learn page (path, curated resources, reading, honest empty
  states, URL handling), the on-request search that sends words to the server only after a click, and the Discover
  action of the command palette (Vitest and Pest).
- **Input history**: limits (entries per tool, tools, size), duplicates, hostile storage contents, credential tools,
  opt-in/opt-out deleting data, and the privacy page toggle (`state/history.test.ts`, `Kit/history.test.tsx`).
- **Web**: tool logic (JSON formatting incl. big numbers and error positions, Base64 incl. UTF-8 and URL-safe,
  UUID v4/v7 bit layout), search, API client error mapping, registry invariants, locale parity, and full-app
  rendering tests (routing, search, language and theme switching, DNS tool against a mocked API).
- **netkit**: config validation, hostname validation, concurrent lookup ordering, error classification, timeouts,
  HTTP handler contract (auth, body limits, unknown fields, panics). Outbound code is tested adversarially:
  `tlscheck` and `sitefiles` reuse the same dialer and are tested against local TLS servers (trust, expiry, hostname,
  protocol versions, redirects to forbidden targets, oversize and binary bodies); `webinspect` covers the address filter (loopback, private, link-local, CGNAT, NAT64, IPv4-mapped IPv6), URL parsing
  (schemes, ports, credentials, numeric hosts), redirect loops, redirects to forbidden targets, TLS trust/expiry and
  timeouts; `rdap` covers bootstrap caching, HTTPS-only servers and error mapping, against local TLS servers.
- **E2E**: health indicator, search → local tool, DNS lookup through nginx → API → netkit → real DNS,
  language persistence, 404 page, regex evaluation in a Web Worker including the timeout for runaway patterns.
- **Accessibility**: every page (home, search, categories and every tool, discovered from the home page so new
  tools are covered automatically, plus 404) must have zero axe violations for WCAG 2.2 AA in both color schemes.
  Automated checks find only part of the issues; keyboard and screen-reader checks remain part of review.

## Flaky-test notes

Rendering a page in jsdom mounts the sidebar with every tool, so the first test of each file is heavy. Vitest runs with
`maxWorkers: 4` and generous timeouts (`test/setup.ts`, `vite.config.ts`) so loaded machines stay deterministic. The
a11y suite waits for finite entrance animations before running axe, otherwise it measures contrast mid-fade.
`smoke.spec.ts › reports a healthy API` needs the `worker` service (queue heartbeat): if `docker compose ps` does not list
it, run `docker compose up -d worker` first. The privacy sweep answers the footer's health poll locally, because ~115 page
loads would otherwise exhaust the API's per-IP rate limit and fail specs running in parallel.

## Tracing

API tests replace the tracer provider with an in-memory exporter (`tests/Feature/Telemetry`) and assert span
names, kinds, parent/child links, W3C propagation to netkit, the request id attribute and the absence of user
data. netkit uses `tracetest.SpanRecorder` (`internal/httpapi/tracing_test.go`).

## Database

Feature tests that touch the database use `RefreshDatabase` against a real PostgreSQL database named
`helpmedev_testing` (created by `infra/postgres/init-dev` in the development stack, and by a service container
in CI). Run them through the stack (`make test-api`) so the database is reachable.

## Conventions

- Tests are deterministic: no real network in unit/feature tests; E2E is the only suite hitting real DNS.
- Every bug fix comes with a test reproducing it. Never weaken a test to make code pass.
- New UI strings must exist in all four locales — parity tests fail otherwise.

## Running E2E against production images

```bash
docker compose -f compose.yaml -f compose.prod.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.prod.yaml --profile e2e run --rm -e E2E_BASE_URL=http://web-ui:8080 e2e
```

CI (`.github/workflows/ci.yml`) runs every suite above (including the `core` package job), plus dependency audits, then boots the production stack
and runs the E2E suite against it.
