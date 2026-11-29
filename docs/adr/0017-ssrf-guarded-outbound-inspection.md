# 0017. Outbound web inspection is confined to the public internet

- Status: Accepted
- Date: 2026-11-28

## Context

Browsers cannot read another origin's response headers or TLS certificate, so the HTTP inspector needs a server to
make the request. A server that fetches user-chosen URLs is the classic SSRF primitive: it could reach Redis,
Postgres, the API or cloud metadata (`169.254.169.254`) from inside the Docker networks.

## Decision

- Only netkit (Go, ADR 0005) connects to user-chosen hosts, through `internal/webinspect`. The API validates early
  (`PublicUrl` rule) but netkit is authoritative.
- Defense in depth, all enforced **at connection time**:
  1. The URL must be http(s), on port 80, 443, 8080 or 8443, with no credentials, no IP literal and a public-looking
     host name (no single labels, no internal suffixes, no numeric TLD).
  2. netkit resolves the name itself and dials only addresses that are globally routable: loopback, private,
     link-local, CGNAT, multicast, unspecified, documentation, NAT64 and 6to4 ranges are refused, and IPv4-mapped IPv6
     is judged by the IPv4 inside. The validated IP is what gets dialed, so DNS rebinding cannot swap it.
  3. Redirects are followed manually (max 5); each hop is parsed and dialed under the same rules.
  4. Response bodies are never read; header count/size, URL length and total time (12 s) are bounded.
- Certificates are verified manually so an untrusted or expired certificate can still be *reported* (the request
  continues only to inspect it; no data of the user is sent).
- Nothing is cached or stored. The audit event has hop count, final status and duration, never the URL or headers.
- The route is rate-limited per IP (default 10/min) and requires the internal token like every netkit route.

## Consequences

- Tests cover the address filter (`IsPublic`), URL parsing, loopback blocking, redirect loops, redirects to forbidden
  targets, TLS trust/expiry and timeouts.
- Inspecting intranet or non-standard ports is intentionally impossible.
- Any future outbound tool must dial through `webinspect.DialPublic` rather than the default `http.Client`. The RDAP
  lookup (`internal/rdap`) does: the IANA bootstrap file and the registries are reached only on public addresses over
  HTTPS, with at most 3 redirects, a 1 MiB body cap and a 24 h bootstrap cache. Unlike the inspector it **does
  disclose the domain to a third party** (the TLD registry); the tool and the privacy page say so, and contact entities
  (personal data) are never extracted.
