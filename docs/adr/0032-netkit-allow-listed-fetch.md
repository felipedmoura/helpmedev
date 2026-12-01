# 0032. Content connectors fetch through netkit's allow-listed `/v1/fetch`

- Status: Accepted
- Date: 2026-12-01

## Context

The content ecosystem (ADR 0031) must read public APIs and feeds on a schedule. The API, worker and scheduler sit on
internal-only Docker networks on purpose; netkit is the only container with internet egress, and its dialer refuses
every non-public address, including after DNS rebinding and on every redirect (ADR 0017). The inspector and RDAP
client let a *visitor* choose the target. Connectors are different: the operator chooses the sources in Git, but a
feed can still redirect, a registry entry can be edited by mistake, and response bodies are untrusted.

## Decision

- **One egress point.** Connectors call `POST /v1/fetch` on netkit through `NetkitClient::fetch`. The network topology
  is unchanged and there is a single SSRF guard to review, written once, in Go.
- **The caller names what it expects.** The request carries the URL and `allowed_hosts`. The URL must be `https` on
  port 443 and its host must match one listed host exactly, and so must every redirect (at most 3). IP literals and
  credentials in the URL are refused. Connections go through `webinspect.DialPublic`.
- **Bounded and typed.** GET only. The decoded body is capped (`NETKIT_FETCH_MAX_BYTES`, default 5 MiB; gzip bombs
  cannot expand past it), the whole fetch is bounded to 12 s (below the server's write timeout) and only JSON and XML
  media types (`application/json`, RSS, Atom, `text/xml`, `+json`, `+xml`) are returned.
- **Credentials stay narrow.** Only `Authorization`, `If-None-Match` and `If-Modified-Since` can be set by the caller,
  and `Accept` within limits. The credential is dropped when a redirect changes host. Request bodies and headers are
  never logged; the API logs only the operation.
- **Source answers are results.** 304, 404, 429 and 5xx come back with `status`, `retry_after` and
  `rate_limit_remaining` and an empty body, so backoff and conditional requests live in the API's connector layer. What
  netkit itself refuses (host not allowed, source unreachable, too large, wrong type) becomes a
  `FetchFailedException`, distinct from `NetkitUnavailableException` (netkit down), so one bad source is never
  mistaken for an outage of the service.
- **Switchable.** `NETKIT_FETCH_ENABLED=false` removes the route. The API then sees netkit as unavailable for fetches
  only; sources degrade, tools and the catalog keep working.

## Alternatives considered

- **A dedicated ingest container with egress and Laravel's HTTP client.** Simpler PHP connectors, but a second SSRF
  guard in a second language and a new place where an outbound path could be forgotten.
- **Giving the worker egress.** Removes the isolation that keeps a compromised dependency in the API from calling out.
- **Letting netkit return parsed items.** It would put source-specific parsing in Go and make every connector a
  cross-language change. Netkit stays a safe pipe; parsing and untrusted-content handling stay in the API.

## Consequences

- Every connector request is one extra internal hop, negligible against a source's own latency.
- A source that needs a header other than the three above, or a non-GET method, needs a deliberate change here.
- Response bodies cross the API boundary as text and are treated as untrusted input by the pipeline (ADR 0031).
