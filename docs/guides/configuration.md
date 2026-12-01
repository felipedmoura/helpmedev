# Configuration

All configuration comes from environment variables. Compose reads them from the root `.env` file
(optional in development, see [`.env.example`](../../.env.example)) and passes them to the services.

## Compose / host

| Variable | Default | Description |
|---|---|---|
| `WEB_PORT` | `5173` dev, `8080` prod | Host port of the web UI. |
| `WEB_BIND` | `0.0.0.0` | Production: interface the web UI port is published on (`127.0.0.1` behind a local proxy). |
| `TUNNEL_TOKEN` | empty | Cloudflare Tunnel token, required by `compose.tunnel.yaml` only. |
| `DEPLOY_PROJECT` / `DEPLOY_DRAIN_SECONDS` / `DEPLOY_WAIT_TIMEOUT` | `helpmedev` / `15` / `300` | Blue-green deploys only ([guide](blue-green-deployment.md)). |
| `API_PORT` | `8000` | Host port of the API (development only). |

## Secrets (required in production)

| Variable | Used by | Description |
|---|---|---|
| `APP_KEY` | api | Laravel encryption key (`base64:` + 32 random bytes). Development generates an ephemeral one. |
| `REDIS_PASSWORD` | api, redis | Enables `requirepass`. Optional in development. |
| `NETKIT_TOKEN` | api, netkit | Shared secret sent as `X-Internal-Token`. ≥ 32 chars in production. |
| `DB_PASSWORD` | api, postgres | PostgreSQL password. Development uses `trust` auth on the internal network instead. |

Generate them with `./scripts/generate-secrets.sh`. Never commit `.env`.

## API (`api/config/helpmedev.php`, `config/services.php`, `config/cors.php`)

| Variable | Default | Description |
|---|---|---|
| `APP_URL` | `http://localhost:8080` | Public base URL. |
| `LOG_LEVEL` | `info` (`debug` in dev) | Minimum log level (JSON on stderr). |
| `RATE_LIMIT_API` | `120` | Requests per minute per IP, all API routes. |
| `RATE_LIMIT_DNS_LOOKUP` | `20` | Requests per minute per IP for DNS lookups. |
| `RATE_LIMIT_ROADMAP_VOTE` | `30` | Roadmap votes (and undo) per minute per IP. |
| `RATE_LIMIT_WEB_INSPECT` | `10` | Requests per minute per IP for the HTTP inspector. |
| `RATE_LIMIT_DOMAIN_RDAP` / `RDAP_CACHE_TTL` | `10` / `600` | Requests per minute per IP for domain registration lookups, and seconds an answer is cached. |
| `RATE_LIMIT_BR_LOOKUP` | `20` | Requests per minute per IP for CEP and CNPJ lookups (both routes together). |
| `RATE_LIMIT_MCP` | `120` | JSON-RPC messages per minute per IP on the MCP endpoint. Tool calls also count against their tool's own limit (shared with the REST route). |
| `MCP_TOKEN` | empty | Empty: the MCP endpoint is public, like the REST API. Set it on private deployments to require `Authorization: Bearer <token>` ([ADR 0022](../adr/0022-agent-tools-webmcp-and-mcp.md)). |
| `BR_CEP_CACHE_TTL` / `BR_CNPJ_CACHE_TTL` | `604800` / `86400` | Seconds a CEP / CNPJ answer is cached ("not found" at most 3600), so each number reaches BrasilAPI at most once per TTL ([ADR 0021](../adr/0021-public-brazilian-records-through-brasilapi.md)). |
| `DNS_LOOKUP_CACHE_TTL` | `60` | Seconds identical lookups are served from cache. |
| `HEALTH_HEARTBEAT_MAX_AGE` | `180` | Seconds after which a missing probe marks the queue as down. |
| `DB_HOST` / `DB_DATABASE` / `DB_USERNAME` | `postgres` / `helpmedev` / `helpmedev` | Set by Compose. |
| `NETKIT_URL` | `http://netkit:8080` | netkit base URL. |
| `NETKIT_TIMEOUT` / `NETKIT_CONNECT_TIMEOUT` | `5` / `1` | Seconds. |
| `NETKIT_INSPECT_TIMEOUT` | `15` | Seconds the API waits for a web inspection (netkit itself stops after 12). |
| `CORS_ALLOWED_ORIGINS` | empty | Comma-separated origins for cross-origin API use. Empty = same-origin only. Also the browser origins (besides `APP_URL`) allowed to call the MCP endpoint. |
| `HELPMEDEV_VERSION` | `0.1.0` | Reported by `GET /api/v1`. |
| `HELPMEDEV_DOCUMENTATION_URL` | empty | Reported by `GET /api/v1`. |

## Tracing (API and netkit)

| Variable | Default | Description |
|---|---|---|
| `OTEL_ENABLED` | `false` | Enables OpenTelemetry tracing ([ADR 0011](../adr/0011-opentelemetry-tracing.md)). `make observability` sets it. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://otel-collector:4318` (Compose; the services alone default to `http://jaeger:4318`) | OTLP/HTTP collector base URL (`/v1/traces` is appended). The `observability` profile runs the collector, which forwards to Jaeger and derives metrics for Prometheus. |
| `OTEL_TRACES_SAMPLER_RATIO` | `1` | Fraction of new traces recorded (parent-based). |
| `OTEL_EXPORTER_OTLP_TIMEOUT` | `2` | API export timeout in seconds. |
| `JAEGER_UI_PORT` | `16686` | Host port of the Jaeger UI (development, `observability` profile). |
| `GRAFANA_PORT` / `GRAFANA_ADMIN_PASSWORD` | `3000` / `admin` | Host port (loopback only) and admin password of Grafana (development, `observability` profile). Change the password before exposing it anywhere else. |

## netkit

| Variable | Default | Description |
|---|---|---|
| `NETKIT_ENV` | `development` | `production` enforces the token. |
| `NETKIT_ADDR` | `:8080` | Listen address. |
| `NETKIT_DNS_UPSTREAM` | `1.1.1.1:53` | Resolver queried for every lookup (`host:port`). |
| `NETKIT_LOOKUP_TIMEOUT` | `3s` | Deadline for a whole lookup (max 10s). |
| `NETKIT_MAX_IN_FLIGHT` | `64` | Maximum concurrent upstream queries. |
| `NETKIT_LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error`. |

## Web UI (build time)

| Variable | Default | Description |
|---|---|---|
| `SEMANTIC_SEARCH` | `true` | Production image build argument: download and serve the optional smart search model (about 150 MB, [ADR 0026](../adr/0026-tool-search-bm25-and-optional-semantic-search.md)). `false` builds an image without it and hides the checkbox. In development, run `node web-ui/scripts/prepare-models.mjs` once to try it. |
| `VITE_API_URL` | `/api` | API base URL. Keep same-origin unless you also configure CORS. |
| `VITE_REPOSITORY_URL` | empty | Shows a "Source code" link in the footer and enables the roadmap's "Suggest an idea" button (a pre-filled GitHub issue; hidden without it). |
| `VITE_SITE_URL` | empty | Public origin (e.g. `https://helpmedev.example`). Enables canonical links and `sitemap.xml` in the build (ADR 0014). |
| `VITE_API_PROXY_TARGET` | `http://localhost:8000` | Dev server proxy target (`http://api:8000` in Compose). |
