# netkit

Internal Go service for network tooling. Today: concurrent DNS lookups. It is reachable only from the API on
the internal Docker network ([ADR 0005](../../docs/adr/0005-go-netkit-service.md)).

- Language: Go 1.27, standard library plus the official OpenTelemetry modules (tracing, opt-in).
- Contract: [api/openapi.yaml](api/openapi.yaml).
- Image: static binary on `distroless/static:nonroot`, read-only root filesystem.

## Responsibilities

- Validate hostnames (public FQDNs only — same rule as the API, enforced again here).
- Resolve A, AAAA, CNAME, MX, NS and TXT records **in parallel** against a fixed upstream resolver
  (never the container resolver, so internal Docker names cannot be discovered).
- Bound every lookup with a deadline and the number of concurrent upstream queries.
- Report a per-type status (`ok`, `no_records`, `not_found`, `timeout`, `failed`) instead of failing whole requests.

Not its job: rate limiting, caching, localization, auditing — the API handles those.

## Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/healthz` | none | Liveness. |
| POST | `/v1/dns/lookup` | `X-Internal-Token` when configured | `{ "hostname": "example.com", "types": ["A", "MX"] }` |

Errors: `{"error": {"code": "...", "message": "..."}}` with `invalid_request`, `invalid_hostname`,
`invalid_types` (400), `unauthorized` (401), `payload_too_large` (413), `internal_error` (500).

## Configuration

| Variable | Default | Description |
|---|---|---|
| `NETKIT_ENV` | `development` | `production` requires `NETKIT_TOKEN` (≥ 32 chars). |
| `NETKIT_ADDR` | `:8080` | Listen address. |
| `NETKIT_TOKEN` | empty | Shared secret expected in `X-Internal-Token`. Empty disables the check (dev only). |
| `NETKIT_DNS_UPSTREAM` | `1.1.1.1:53` | Resolver used for every query. |
| `NETKIT_LOOKUP_TIMEOUT` | `3s` | Deadline for a whole lookup (≤ 10s). |
| `NETKIT_MAX_IN_FLIGHT` | `64` | Concurrent upstream queries across all requests. |
| `NETKIT_LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error`. |

## Failure handling

- HTTP server timeouts: read header 2s, read 5s, write 15s, idle 60s; header limit 8 KiB; body limit 4 KiB.
- Lookup deadline per request; types that miss it report `timeout`.
- Panics are recovered and answered with `500 internal_error`.
- Graceful shutdown on SIGTERM (10s).
- The API calls netkit with a 5s timeout and no retries, and maps failures to `503 service_unavailable`.

## Observability

JSON logs on stderr (`log/slog`), one line per request (method, path, status, duration, `request_id`; never
request bodies). `X-Request-Id` is reused from the API when safe, otherwise generated.

## Tracing

With `OTEL_ENABLED=true`, requests to `/v1/*` get a server span (`otelhttp`) that continues the API's
`traceparent` and carries `helpmedev.request_id`; each record type gets a `dns.resolve <TYPE>` child span with
`dns.record_type`, `dns.status` and `dns.records`. The queried hostname is never recorded. `/healthz` is not traced.
Exported over OTLP/HTTP to `OTEL_EXPORTER_OTLP_ENDPOINT` (default `http://jaeger:4318`).

| Variable | Default | Description |
|---|---|---|
| `OTEL_ENABLED` | `false` | Enable tracing. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://jaeger:4318` | Collector base URL. |
| `OTEL_TRACES_SAMPLER_RATIO` | `1` | Parent-based sampling ratio for new traces. |

## Development

```bash
# from the repository root (no local Go needed)
make test-netkit
make lint-netkit

# or with a local Go toolchain
cd services/netkit
go test -race ./...
NETKIT_DNS_UPSTREAM=1.1.1.1:53 go run ./cmd/netkit
curl -s localhost:8080/v1/dns/lookup -d '{"hostname":"example.com","types":["A","MX"]}'
```

Layout: `cmd/netkit` (entrypoint, `healthcheck` subcommand), `internal/config`, `internal/dns` (validation,
resolution), `internal/httpapi` (handlers, middleware).
