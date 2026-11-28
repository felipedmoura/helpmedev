# Testing

| Layer | Tooling | Location | Command |
|---|---|---|---|
| API unit + feature | Pest 5 (PHPUnit 12) | `api/tests/{Unit,Feature}` | `make test-api` |
| API static analysis | PHPStan + Larastan (level 8) | `api/phpstan.neon` | `make lint-api` |
| API formatting | Pint (Laravel preset) | `api/pint.json` | `make lint-api` / `make format` |
| Web unit + component | Vitest 5, Testing Library, jsdom | `web-ui/**/*.test.ts(x)` | `make test-web` |
| Web static checks | ESLint (strict type-checked), Prettier, `tsc -b` | `web-ui/eslint.config.js` | `make lint-web` |
| netkit | `go test` (+ `-race` in CI), `go vet`, `gofmt`, govulncheck (CI) | `services/netkit/**/_test.go` | `make test-netkit` |
| End-to-end | Playwright (Chromium) against the real stack | `web-ui/e2e/smoke.spec.ts` | `make e2e` |
| Accessibility | axe-core (WCAG 2.0–2.2 A/AA) via Playwright, light + dark | `web-ui/e2e/a11y.spec.ts` | `make e2e` |

## What is covered

- **API**: response contracts (exact JSON), validation and localized messages in several locales, hostname rule
  (accepted/rejected tables), caching, rate limiting, error envelope for 404/405/422/429/503, request-id handling,
  CORS allow-list, health states (unknown, up, degraded, stale heartbeat, cache down), event dispatch and audit
  listeners, translation key parity across `en/pt/es/fr`. External calls use `Http::fake()` with
  `preventStrayRequests()`.
- **Web**: tool logic (JSON formatting incl. big numbers and error positions, Base64 incl. UTF-8 and URL-safe,
  UUID v4/v7 bit layout), search, API client error mapping, registry invariants, locale parity, and full-app
  rendering tests (routing, search, language and theme switching, DNS tool against a mocked API).
- **netkit**: config validation, hostname validation, concurrent lookup ordering, error classification, timeouts,
  HTTP handler contract (auth, body limits, unknown fields, panics).
- **E2E**: health indicator, search → local tool, DNS lookup through nginx → API → netkit → real DNS,
  language persistence, 404 page, regex evaluation in a Web Worker including the timeout for runaway patterns.
- **Accessibility**: every page (home, search, categories and every tool, discovered from the home page so new
  tools are covered automatically, plus 404) must have zero axe violations for WCAG 2.2 AA in both color schemes.
  Automated checks find only part of the issues; keyboard and screen-reader checks remain part of review.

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

CI (`.github/workflows/ci.yml`) runs every suite above, plus dependency audits, then boots the production stack
and runs the E2E suite against it.
