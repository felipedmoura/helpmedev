# Repository structure

```text
.
├── api/                         Laravel API (PHP 8.5, Laravel 13)
│   ├── app/
│   │   ├── Builders/             Custom Eloquent builders (query scopes)
│   │   ├── Console/Commands/     Artisan commands (resources:sync)
│   │   ├── Data/<Domain>/        Immutable data objects between layers
│   │   ├── Enums/                Centralized enums (ErrorCode, Locale, CacheKey, RateLimit, Log/LogAction, …)
│   │   ├── Events/<Domain>/      Domain events
│   │   ├── Exceptions/           ApiException base, ApiExceptionRenderer, <Domain>/ exceptions
│   │   ├── Http/
│   │   │   ├── Controllers/      Thin, final controllers (@route docblocks)
│   │   │   ├── Integrations/     Clients for internal services (Netkit/)
│   │   │   ├── Middleware/       Request id, request log, locale, JSON negotiation
│   │   │   ├── Requests/         FormRequest base + <Domain>/ requests
│   │   │   └── Resources/        JSON contracts per domain
│   │   ├── Jobs/<Domain>/        Queued jobs
│   │   ├── Listeners/Logs/       Audit listeners (one per domain)
│   │   ├── Models/               Eloquent models
│   │   ├── Rules/                Custom validation rules
│   │   └── Services/             Use cases
│   ├── config/helpmedev.php      App-specific settings (rate limits, cache TTLs, health)
│   ├── database/                 migrations/, factories/, data/resources.json (curated catalog)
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
│   │   │   ├── Catalog/          Home, search, category pages, tool cards
│   │   │   ├── Resources/        Resources/Discover directory pages
│   │   │   ├── Common/           Theme toggle, language switcher, API status
│   │   │   └── Tools/            registry.ts, types.ts, ToolPage/, one folder per custom tool,
│   │   │                         Kit/ (generic components) and domain folders (Documents, Identity, Strings, Math, Dates, Misc)
│   │   ├── hooks/{app,ui}/       Navigation helpers, clipboard, document title
│   │   ├── i18n/                 i18next setup + shared locale files
│   │   ├── state/                UI preferences (theme)
│   │   ├── theme/                Tailwind entry + design tokens
│   │   └── types/{api,models}/   Request DTOs and response models
│   ├── e2e/                      Playwright specs
│   ├── test/                     Vitest setup and render helpers
│   └── docker/                   nginx config, dev entrypoint
├── services/
│   └── netkit/                   Go network service (cmd/, internal/, api/openapi.yaml)
├── infra/                        Redis start script, Postgres dev init (testing database)
├── docs/                         Architecture, guides, ADRs, API contract
├── scripts/                      Helper scripts (secrets)
├── compose.yaml                  Base services and networks
├── compose.override.yaml         Development (auto-loaded)
├── compose.prod.yaml             Production overrides
└── Makefile                      Shortcuts (make help)
```
