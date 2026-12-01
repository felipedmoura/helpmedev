# 0028. Observability of agent tool calls

- Status: Accepted
- Date: 2026-12-01

## Context

Agents call the network tools through the MCP endpoint (ADR 0022). Nothing told us which tools they use, how often a
call fails because the agent sent bad arguments (a sign that a description or schema is misread, see the benchmark of
ADR 0024), or how long a call takes. Traces existed (ADR 0011) but no metrics, and the privacy rule of that ADR is
strict: spans never carry arguments, query strings, IP addresses, user agents or queried hostnames.

## Decision

- **One span per tool call**, `execute_tool <tool>`, child of the request span, with the OpenTelemetry GenAI
  attributes `gen_ai.operation.name = execute_tool` and `gen_ai.tool.name`, plus `helpmedev.mcp.outcome`
  (`ok`, `invalid_input`, `rate_limited`, `unavailable`). The call to netkit becomes a child span, so one trace shows
  where the time went. Nothing else is attached: not the arguments, and not who called, because the user agent is
  forbidden by ADR 0011 and a stateless MCP call does not carry the client's name anyway.
- **Metrics come from the spans, not from code.** An OpenTelemetry Collector (`span_metrics` connector) turns spans
  into call counters and latency histograms keyed by span name, tool and outcome, for Prometheus. The services
  gained no metrics library and no new dependency; the collector also forwards the traces to Jaeger.
- **Low cardinality by construction:** tools are the closed `McpToolName` enum, outcomes the closed `McpToolOutcome`
  enum, so the series count is bounded by design.
- **Dashboard as code**: Grafana provisions the data sources and one dashboard, "Agents / MCP tool calls" (calls per
  tool and outcome, share of calls that did not succeed, latency p50 and p95, API request rate), from
  `infra/grafana/`.
- **Opt-in with the existing profile** (`--profile observability`, `make observability`), development defaults: the
  Grafana port is published on loopback only, telemetry stays on the internal `telemetry` network, analytics and update
  checks are off, and the admin password is configurable (`GRAFANA_ADMIN_PASSWORD`).

## Consequences

- A tool with many `invalid_input` calls points at a schema or description agents misread: the dashboard and the
  benchmark now measure the same thing from two sides, in production and on a fixed dataset.
- Only the network tools exposed over HTTP are measured. Local tools run inside the agent's own process (MCP over
  stdio, WebMCP) and cannot be observed from here, by design.
- Latency includes the netkit call and any upstream wait, not just our code; use the trace to separate them.
- Running it in production is a deployment choice: add the profile to the stack and publish Grafana behind your own
  authentication. The compose file does not do that for you.
- The panels were checked end to end with spans in the real format (collector, Prometheus queries and Grafana
  provisioning); a unit test of the API asserts the span, its attributes and that arguments never appear in it.
