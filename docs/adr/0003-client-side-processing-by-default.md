# 0003. Tools process data in the browser by default

- Status: Accepted
- Date: 2026-11-28

## Context

Developers paste tokens, payloads, configuration and logs into tools like these. Sending them to a server is
a privacy risk and a liability, and it costs infrastructure.

## Decision

- A tool runs **entirely in the browser** unless that is technically impossible or clearly inadequate
  (e.g. DNS queries, which browsers cannot issue).
- Every tool declares `processing: ToolProcessing.Client | ToolProcessing.Server` in its manifest. The UI shows
  this as a **Local / Server** badge, and the tool page explains where data goes.
- Server-side tools must: accept only what they need, never persist user input, keep it out of logs
  (request logs exclude bodies and query strings; audit events exclude user input), and send
  `Cache-Control: no-store`.
- Nothing is sent to third parties (no analytics, no CDN fonts: fonts are self-hosted).

## Consequences

- Most tools need no backend change at all, which lowers the bar for contributors.
- Server tools need an explicit justification in review.
