# Getting started

Only **Docker** (Engine 24+ with Compose v2) is required. PHP, Composer, Node.js and Go run inside containers.

## Development

```bash
git clone <repository-url> helpmedev && cd helpmedev
docker compose up -d --build        # or: make up
```

The first start installs Composer and npm dependencies inside the containers (a few minutes). The one-shot
`migrate` service then applies migrations and syncs the curated catalog before the API starts.
Follow progress with `docker compose logs -f api web-ui`.

| URL | What |
|---|---|
| http://localhost:5173 | Web UI (Vite dev server, hot reload) |
| http://localhost:8000/api/v1 | API (published in development only) |
| http://localhost:8000/api/v1/health | Readiness (`degraded` for up to one minute after start, then `up`) |

Source code is bind-mounted: edits to `api/` and `web-ui/` apply without rebuilding. Dependencies are
reinstalled automatically when `composer.lock` or `package-lock.json` change (on container restart).

Useful commands (`make help` lists all):

```bash
make ps            # service status and health
make logs          # follow all logs (JSON lines)
make test          # Pest + Vitest + go test
make lint          # Pint, PHPStan, ESLint, Prettier, tsc, gofmt, go vet
make e2e           # Playwright against the running stack (a full run takes ~15 minutes)
make core          # build and test @helpmedev/core and its CLI (needs Node 24)
make check-links   # verify every Resources/Discover URL (needs network)
make down          # stop
docker compose exec api php artisan route:list
docker compose exec api php artisan resources:sync     # after editing api/database/data/resources.json
docker compose exec api php artisan content:sources-sync   # after editing api/database/data/content-sources.json
docker compose exec api php artisan content:status         # what content ingestion is doing: sources, health, last 24 hours
docker compose exec api php artisan content:ingest --now   # collect from every source right now
docker compose exec postgres psql -U helpmedev          # database shell (development)
docker compose exec web-ui npm run build
```

Ports can be changed with `WEB_PORT` and `API_PORT` (see [configuration.md](configuration.md)).

### Tracing

```bash
make observability        # OTEL_ENABLED=true + collector, Jaeger (:16686), Prometheus and Grafana (:3000, admin/admin)
```

Search for service `helpmedev-api` or `netkit`. A DNS lookup shows one trace spanning both services; the API's
`X-Request-Id` is on the server spans (`helpmedev.request_id`) and the trace id is in the API's JSON logs
(`extra.trace_id`). Run `make up` again to switch tracing off.

Grafana (http://localhost:3000, loopback only, password `GRAFANA_ADMIN_PASSWORD`) has a provisioned dashboard, **HelpMeDev → Agents / MCP
tool calls**: calls, outcomes, failure share and latency per MCP tool, derived from the spans
([ADR 0028](../adr/0028-agent-observability.md)).

## Production

```bash
cp .env.example .env
./scripts/generate-secrets.sh >> .env     # APP_KEY, REDIS_PASSWORD, NETKIT_TOKEN
docker compose -f compose.yaml -f compose.prod.yaml up -d --build --wait     # or: make prod-up
```

The site is served on http://localhost:8080 (`WEB_PORT`). Only `web-ui` is published; put a TLS-terminating
reverse proxy or load balancer in front of it. Production differences:

- Immutable images (code baked in, `composer install --no-dev`, optimized autoloader, cached config/routes/events).
- Read-only root filesystems with tmpfs for runtime caches; `restart: unless-stopped`.
- Secrets are mandatory: Compose refuses to start without them; netkit refuses tokens shorter than 32 chars.
- `APP_DEBUG=false`, OPcache without timestamp validation, PHP request body limit 64 KB.

Optional build argument `VITE_SITE_URL` (for example `https://tools.example.org`) adds canonical links and
`sitemap.xml` to the prerendered pages. The web UI registers a service worker in production builds only, so the app
works offline after the first visit; dev servers are never cached.

### Behind a Cloudflare Tunnel

`compose.tunnel.yaml` adds `cloudflared` and removes the published port, so the server needs no open inbound port.

1. Cloudflare Zero Trust → Networks → Tunnels → create a tunnel (Docker) and copy its token into `.env` as `TUNNEL_TOKEN`.
2. In the tunnel, add a public hostname (your domain) with service `http://web-ui:8080`.
3. Set `APP_URL` and `VITE_SITE_URL` to the public `https://` origin in `.env`, then:

```bash
docker compose -f compose.yaml -f compose.prod.yaml -f compose.tunnel.yaml up -d --build --wait
```

Notes:

- The tunnel configuration mounts `infra/nginx/real-ip-cloudflare.conf`, so rate limits and logs use the visitor's
  `CF-Connecting-IP` instead of the container's address. Never mount it when `web-ui` is reachable directly: the header
  could be forged.
- `cloudflared` is only on the `edge` network: it cannot reach the API, Redis or PostgreSQL.
- In the Cloudflare dashboard, turn off Web Analytics auto-injection, Rocket Loader and Auto Minify (the CSP allows
  only same-origin scripts) and enable "Always Use HTTPS" and HSTS. Add a WAF rate-limiting rule on `/api/*` if the
  site is attacked; Cloudflare caches nothing under `/api/` by default.
- Without the tunnel, bind to loopback behind your own proxy with `WEB_BIND=127.0.0.1`.
- Smart search is opt-in, but every person who turns it on downloads about 150 MB from `/models/`. Add a Cloudflare
  Cache Rule (Rules → Cache Rules) for URI Path starting with `/models/`: Eligible for cache, Edge TTL one year, so the
  files come from Cloudflare's edge instead of your server (the files never change under the same URL). Build with
  `SEMANTIC_SEARCH=false` to leave the model out entirely.

For deploys without downtime, use the blue-green setup instead: [blue-green-deployment.md](blue-green-deployment.md).

Upgrading (single stack, restarts the application): `git pull && docker compose -f compose.yaml -f compose.prod.yaml up -d --build --wait`.
Migrations and the catalog sync run automatically through the `migrate` service.

## Troubleshooting

| Symptom | Check |
|---|---|
| `api` unhealthy on first start | `docker compose logs api` — Composer may still be installing. |
| `api` never starts | `docker compose logs migrate` — a migration or catalog validation error stops the stack on purpose. |
| Health stays `degraded` | `docker compose logs worker scheduler`; the queue heartbeat comes from them. |
| DNS lookups return `service_unavailable` | `docker compose logs netkit`; the host must allow outbound DNS to `NETKIT_DNS_UPSTREAM`. |
| HTTP inspector or domain lookup fails | The `netkit` container needs outbound HTTPS (it reaches public sites and registries). After pulling changes to `services/netkit`, rebuild it: `docker compose up -d --build netkit`. |
| Email check says the host name is invalid | Same cause: an old `netkit` image still rejects `_dmarc` / `_domainkey` labels; rebuild it. |
| Port already in use | Set `WEB_PORT` / `API_PORT` in `.env`. |
