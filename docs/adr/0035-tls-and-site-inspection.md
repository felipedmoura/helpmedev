# 0035. TLS and site inspection reuse the SSRF-guarded dialer

- Status: Accepted; extends [0017](0017-ssrf-guarded-outbound-inspection.md)
- Date: 2026-12-02

## Context

Two more questions need a server because a browser cannot answer them: "what certificate and TLS versions does this host
present?" (raw TLS connections are impossible from a page) and "what do this site's `robots.txt`, `sitemap.xml`,
`security.txt` and home page say?" (cross-origin reads are blocked by CORS). Both mean connecting to hosts a stranger
names, so both inherit the risks of ADR 0017: SSRF into the internal Docker networks, DNS rebinding, and using the
service as a port scanner or an open proxy.

## Decision

- **Same dialer, same address rules.** `internal/tlscheck` and `internal/sitefiles` connect only through
  `webinspect.DialPublic` (the name is resolved once in netkit and only globally routable addresses are dialed), and
  parse targets with the inspector's URL policy (`webinspect.ParseWith`): public hostnames, no IP literals, no
  credentials, no internal suffixes. The API repeats the checks as early validation; netkit stays authoritative.
- **TLS check is not a port prober.** Only TLS-on-connect ports are accepted (443, 465, 636, 853, 993, 995, 8443).
  STARTTLS ports are excluded because speaking SMTP or IMAP first would turn the tool into a banner grabber. Every
  connection ends right after the handshake and sends nothing. A host that cannot be reached is not probed once per
  protocol version, which bounds the load to one connection on failure and five on success. TLS 1.0/1.1 are probed
  only to report that they are accepted.
- **Site files are a fixed list, not a proxy.** Exactly five paths on the origin are requested (`/`, `/robots.txt`,
  `/sitemap.xml`, `/.well-known/security.txt`, `/llms.txt`); no path or query comes from the caller, so the tool cannot be
  used to fetch arbitrary pages. Redirects (at most 3) are re-validated like the inspector's. Certificates are
  verified here, unlike the inspector, because the content is being read. Only text-like content types are returned,
  capped after decompression (256 KiB for the home page, 128 KiB for the rest), as valid UTF-8 without NUL bytes, and
  only for 2xx answers.
- **Third-party text is data.** The API passes bodies through untouched and the web UI shows them as text: robots and
  security.txt are parsed with plain string code, sitemap and home-page metadata with an inert `DOMParser` (no script
  runs and nothing is fetched), and URLs found in a sitemap are never turned into links. The MCP tool returns only a
  6 000-byte excerpt per file so an agent cannot be flooded with, or steered by, a large foreign document.
- **Nothing is stored, nothing identifying is audited.** No caching; the audit events (`tls.check_performed`,
  `web.site_files_read`) carry counts, a trust flag and the duration, never the host, URL, certificate or body.
  Each route has its own rate limit (default 10/min per IP), since a call costs five connections.
- **The two sides meet in the browser.** The TLS tool offers its returned PEM chain to the client-side Certificate
  Chain Checker ([0034](0034-certificate-tools-in-the-browser.md)) through the URL fragment, so signature and order
  analysis happens locally and the server never needs to learn what the user does with the chain.

## Consequences

- Tests cover loopback/private/credential/port rejection, redirects to forbidden targets and to port 6379, redirect
  loops, oversize and binary bodies, NUL/invalid UTF-8 sanitization, untrusted/expired/mismatched certificates,
  protocol version detection, non-TLS listeners, and the API contract (validation, 503 on contract violations, audit
  events without user data, rate limits).
- TLS results are a point-in-time view from our network: they do not replace a full scanner (no cipher enumeration,
  no revocation checking, no SNI-less or client-certificate behavior).
- Any new outbound tool must follow the same rules: dial through `DialPublic`, restrict what is requested, bound
  time and size, and audit without user data.
