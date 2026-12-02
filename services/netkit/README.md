# netkit

Internal Go service for network tooling: concurrent DNS lookups, SSRF-guarded web inspection, TLS certificate checks, public site files and RDAP domain lookups.
It is reachable only from the API on the internal Docker network ([ADR 0005](../../docs/adr/0005-go-netkit-service.md)).

- Language: Go 1.27, standard library plus the official OpenTelemetry modules (tracing, opt-in).
- Security model for outbound requests: [ADR 0017](../../docs/adr/0017-ssrf-guarded-outbound-inspection.md).
- Contract: [api/openapi.yaml](api/openapi.yaml).
- Image: static binary on `distroless/static:nonroot`, read-only root filesystem.

## Responsibilities

- Validate hostnames (public FQDNs only — same rule as the API, enforced again here).
- Resolve A, AAAA, CNAME, MX, NS and TXT records **in parallel** against a fixed upstream resolver
  (never the container resolver, so internal Docker names cannot be discovered).
- Bound every lookup with a deadline and the number of concurrent upstream queries.
- Report a per-type status (`ok`, `no_records`, `not_found`, `timeout`, `failed`) instead of failing whole requests.

- **Reverse DNS**: PTR lookup of public addresses with forward confirmation (`internal/dns`); the shared address filter lives
  in `internal/netguard`.
- **Inspect URLs** (`internal/webinspect`): GET without reading bodies, up to 5 redirects followed manually, headers and
  TLS certificate (trust, expiry, SANs, key) per hop. The host is resolved here and only public addresses are dialed.
- **Check TLS** (`internal/tlscheck`): handshake with a public host (443, 465, 636, 853, 993, 995 or 8443; TLS on connect only),
  then one handshake per protocol version in parallel. Returns the session, the chain with PEM, trust for the host and
  which of TLS 1.0 to 1.3 the host accepts. Nothing is sent after the handshake.
- **Read site files** (`internal/sitefiles`): the home page, `/robots.txt`, `/sitemap.xml`, `/.well-known/security.txt` and
  `/llms.txt` of a site's origin, in parallel. The paths are constants, redirects are re-validated, only text-like
  bodies are returned (256 KiB for the home page, 128 KiB for the rest) and certificates are verified.
- **Look up domain registration** (`internal/rdap`): finds the TLD's RDAP server in the IANA bootstrap file (cached 24 h,
  HTTPS only) and returns registrar, status, dates, name servers and DNSSEC. Contact entities are never extracted.

Not its job: rate limiting, caching, localization, auditing — the API handles those.

## Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/healthz` | none | Liveness. |
| POST | `/v1/dns/lookup` | `X-Internal-Token` when configured | `{ "hostname": "example.com", "types": ["A", "MX"] }` |
| POST | `/v1/dns/reverse` | same | `{ "ip": "1.1.1.1" }`: PTR names, each with `confirmed` (resolves back to the IP) |
| POST | `/v1/web/inspect` | same | `{ "url": "https://example.com" }`: hops with status, headers, TLS; fetch failures are per-hop `error` codes |
| POST | `/v1/tls/check` | same | `{ "host": "example.com", "port": 443 }`: session, chain, trust and accepted protocol versions; handshake failures are an `error` code |
| POST | `/v1/web/files` | same | `{ "url": "https://example.com" }`: status, content type and text of five fixed files of the origin |
| POST | `/v1/rdap/domain` | same | `{ "domain": "example.com" }`: registrar, status, dates, name servers, DNSSEC |

Errors: `{"error": {"code": "...", "message": "..."}}` with `invalid_request`, `invalid_hostname`,
`invalid_types`, `invalid_url`, `invalid_domain`, `invalid_ip`, `invalid_target` (400), `unauthorized` (401), `not_found` (404, RDAP: unregistered),
`payload_too_large` (413), `unsupported_tld` (422, RDAP), `internal_error` (500), `registry_unavailable` (502).

Hostnames accept one leading-underscore service label (`_dmarc`, `_domainkey`); `my_host.com` is still rejected.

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
- Web inspection, TLS checks and site file reads stop after 12 s in total; RDAP requests after 8 s, with a 1 MiB body cap and at most 3 HTTPS-only redirects.
- Lookup deadline per request; types that miss it report `timeout`.
- Panics are recovered and answered with `500 internal_error`.
- Graceful shutdown on SIGTERM (10s).
- The API calls netkit with a 5s timeout (15s for web inspection and RDAP) and no retries, and maps failures to `503 service_unavailable`.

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
resolution), `internal/webinspect` (URL parsing, public-address dialer, redirect chain, TLS), `internal/rdap`
(bootstrap and registry client), `internal/httpapi` (handlers, middleware).
