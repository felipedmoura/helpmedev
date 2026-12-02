# Architecture Decision Records

Short records of decisions that shape the codebase. Format: context, decision, consequences
([Michael Nygard's template](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)).
A superseded ADR is kept and marked as such; it is never rewritten.

| # | Decision | Status |
|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-repository-layout-and-service-boundaries.md) | Monorepo with Laravel as the only public backend | Accepted |
| [0003](0003-client-side-processing-by-default.md) | Tools process data in the browser by default | Accepted |
| [0004](0004-typed-explicit-tool-registry.md) | Typed, explicit tool registry instead of plugins | Accepted |
| [0005](0005-go-netkit-service.md) | A Go service for network tooling; no Java/Python yet | Accepted |
| [0006](0006-no-relational-database-yet.md) | No relational database yet; Redis for cache, queue and rate limits | Partially superseded by 0010 |
| [0007](0007-backend-conventions.md) | Backend layering and conventions | Accepted |
| [0008](0008-frontend-stack.md) | Frontend stack and conventions | Accepted |
| [0009](0009-observability-and-health.md) | Structured logs, request ids and an asynchronous health probe | Accepted |
| [0010](0010-local-usage-personalization.md) | Local-only usage personalization (pins, recents, most used) | Accepted; amended by 0019 |
| [0010](0010-postgresql-for-the-curated-catalog.md) | PostgreSQL for the curated Resources/Discover catalog | Accepted |
| [0011](0011-opentelemetry-tracing.md) | Distributed tracing with OpenTelemetry | Accepted |
| [0012](0012-data-driven-tool-kit.md) | Data-driven tool kit for the bulk of the catalog | Accepted |
| [0013](0013-shareable-tool-state-in-the-url-fragment.md) | Shareable tool state lives in the URL fragment | Accepted |
| [0014](0014-build-time-seo-prerender.md) | Build-time SEO pass instead of server-side rendering | Accepted |
| [0015](0015-offline-first-service-worker.md) | Offline support through a generated service worker | Accepted |
| [0016](0016-smart-paste-and-tool-handoff.md) | Smart paste and tool-to-tool handoff | Accepted |
| [0017](0017-ssrf-guarded-outbound-inspection.md) | Outbound web inspection is confined to the public internet | Accepted |
| [0018](0018-core-package-and-cli.md) | A publishable core package and a CLI built from the app's own logic | Accepted |
| [0019](0019-opt-in-input-history.md) | Opt-in input history, stored only in this browser | Accepted |
| [0020](0020-roadmap-board-and-anonymous-votes.md) | A public roadmap board with anonymous votes | Accepted |
| [0021](0021-public-brazilian-records-through-brasilapi.md) | Public Brazilian records (CEP, CNPJ) are looked up through BrasilAPI | Accepted |
| [0022](0022-agent-tools-webmcp-and-mcp.md) | One agent tool catalog, served through WebMCP, MCP over stdio and MCP over HTTP | Accepted |
| [0023](0023-blue-green-deployments.md) | Zero-downtime deploys with blue-green colors behind a router | Accepted |
| [0024](0024-tool-calling-benchmark.md) | A reproducible tool-calling benchmark for the agent tools | Accepted |
| [0025](0025-ai-features-with-the-users-own-key.md) | AI features with the person's own Anthropic key | Accepted |
| [0026](0026-tool-search-bm25-and-optional-semantic-search.md) | Tool search: relevance ranking by default, optional semantic search in the browser | Accepted |
| [0027](0027-ai-assistant.md) | An "explain this" assistant with the person's own key | Accepted |
| [0028](0028-agent-observability.md) | Observability of agent tool calls: spans, derived metrics and a Grafana dashboard | Accepted |
| [0029](0029-native-laravel-package.md) | A native Laravel package instead of wrapping Node | Accepted |
| [0030](0030-locale-prefixed-urls-for-seo.md) | Portuguese gets its own URLs (`/pt/...`) for search engines | Accepted |
| [0031](0031-automated-content-ingestion.md) | Automated content ingestion: discover, don't curate | Accepted |
| [0032](0032-netkit-allow-listed-fetch.md) | Content connectors fetch through netkit's allow-listed `/v1/fetch` | Accepted |
| [0033](0033-local-interest-model.md) | Personalization from a profile that never leaves the browser | Accepted |
| [0034](0034-certificate-tools-in-the-browser.md) | Certificate tools parse and verify in the browser | Accepted |
| [0035](0035-tls-and-site-inspection.md) | TLS and site inspection reuse the SSRF-guarded dialer | Accepted |

New ADR: copy the latest file, increment the number, and add it to this table in the same pull request as the change.
