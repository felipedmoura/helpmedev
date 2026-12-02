# Repository structure

```text
.
├── api/                         Laravel API (PHP 8.5, Laravel 13)
│   ├── app/
│   │   ├── Builders/             Custom Eloquent builders (query scopes)
│   │   ├── Console/Commands/     Artisan commands (resources:sync) and Content/ (content:status, ingest, review, ...)
│   │   ├── Data/<Domain>/        Immutable data objects between layers
│   │   ├── Enums/                Centralized enums (ErrorCode, Locale, CacheKey, RateLimit, Log/LogAction, …)
│   │   ├── Events/<Domain>/      Domain events
│   │   ├── Exceptions/           ApiException base, ApiExceptionRenderer, <Domain>/ exceptions
│   │   ├── Http/
│   │   │   ├── Controllers/      Thin, final controllers (@route docblocks)
│   │   │   ├── Integrations/     Clients for internal services (Netkit/)
│   │   │   ├── Middleware/       Request id, request log, locale, JSON negotiation, MCP endpoint guard
│   │   │   ├── Requests/         FormRequest base + <Domain>/ requests
│   │   │   └── Resources/        JSON contracts per domain
│   │   ├── Jobs/<Domain>/        Queued jobs (Health/, Content/: ingestion, dispatch, retention)
│   │   ├── Listeners/Logs/       Audit listeners (one per domain)
│   │   ├── Models/               Eloquent models
│   │   ├── Rules/                Custom validation rules
│   │   └── Services/             Use cases; Mcp/ (MCP server, tool registry, Tools/ per network tool);
│   │                             Content/ (IngestionService, Taxonomy, Connectors/ one class per source type, Pipeline/ one class per stage)
│   ├── config/helpmedev.php      App-specific settings (rate limits, cache TTLs, health)
│   ├── database/                 migrations/, factories/, data/{resources,roadmap}.json (curated content),
│   │                             data/content-sources.json and taxonomy.json (ingestion sources and classification rules)
│   ├── lang/{en,pt,es,fr}/       Server-side translations
│   ├── routes/api/               index.php → v1.php (versioned)
│   ├── tests/{Feature,Unit}/     Pest
│   └── docker/                   Caddyfile, entrypoint, php.ini
├── web-ui/                      React SPA
│   ├── app/                      Thin route modules + router table, providers, layout
│   ├── src/
│   │   ├── api/                  client → routes → fetchers → hooks (TanStack Query)
│   │   ├── components/{ui,layout}/  Primitives (_ui) and layout pieces (_layout)
│   │   ├── enums/                Mirrors of API enums + UI enums
│   │   ├── features/
│   │   │   ├── Agents/           Agent tool catalog (contract, validator, tools/, prompts), WebMCP bridge, /agents page
│   │   │   ├── Catalog/          Home, search, category pages, tool cards
│   │   │   ├── Resources/        Resources/Discover directory pages
│   │   │   ├── Command/          Command palette (search, actions, smart paste)
│   │   │   ├── Common/           Theme toggle, language switcher, API status
│   │   │   ├── Privacy/          Privacy page (stored data, clear button)
│   │   │   ├── Roadmap/          Public roadmap board (columns, cards, anonymous votes)
│   │   │   └── Tools/            registry.ts, types.ts, ToolPage/, one folder per custom tool (JsonFormatter,
│   │   │                         DnsLookup, EmailAuth, WebInspect, TlsCheck, SiteFiles, DomainRdap, BrLookup, Certificates…), Kit/ (generic components,
│   │   │                         permalinks, Send to), Detect/ (smart paste) and domain folders (Documents,
│   │   │                         Identity, Strings, Math, Dates, Misc, Developer)
│   │   ├── hooks/{app,ui}/       Navigation helpers, clipboard, document title
│   │   ├── i18n/                 i18next setup + shared locale files
│   │   ├── state/                Local-only state: theme, usage (pins, recents), favorites
│   │   ├── theme/                Tailwind entry + design tokens
│   │   └── types/{api,models}/   Request DTOs and response models
│   ├── build/                    Build-time plugins: SEO prerender, service worker, sitemap (pure helpers tested)
│   ├── public/                   favicon, web manifest
│   ├── e2e/                      Playwright specs (smoke, a11y, privacy guard)
│   ├── test/                     Vitest setup and render helpers
│   └── docker/                   nginx config, dev entrypoint
├── packages/
│   ├── core/                     @helpmedev/core: library, CLI and MCP stdio server built from the web UI's logic (ADR 0018, 0022)
│   ├── evals/                    Tool-calling benchmark of the agent tools: datasets, graders, providers (ADR 0024)
│   └── search-eval/              Retrieval benchmark of the tool search: datasets, baselines, embedding models (ADR 0026)
├── services/
│   └── netkit/                   Go network service (cmd/, internal/{dns,netguard,webinspect,tlscheck,sitefiles,rdap,brasilapi,fetch,httpapi}, api/openapi.yaml)
├── infra/                        Redis start script, Postgres dev init, nginx real-ip snippets
├── deploy/blue-green/            Blue-green router and Compose overrides (ADR 0023)
├── docs/                         Architecture, guides, ADRs, API contract
├── scripts/                      Helper scripts (secrets, blue-green deploy, catalog link check)
├── .github/workflows/            CI (ci.yml) and the weekly catalog link check (links.yml)
├── compose.yaml                  Base services and networks
├── compose.override.yaml         Development (auto-loaded)
├── compose.prod.yaml             Production overrides
├── compose.tunnel.yaml           Optional Cloudflare Tunnel (single stack)
└── Makefile                      Shortcuts (make help)
```
