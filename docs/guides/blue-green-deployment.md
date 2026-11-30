# Zero-downtime deploys (blue-green)

The single-stack production setup ([getting-started.md](getting-started.md#production)) restarts the application on
every deploy. The blue-green setup keeps the site answering while a new release starts: two copies of the application
("colors") take turns behind a small nginx router. Design and trade-offs: [ADR 0023](../adr/0023-blue-green-deployments.md).

```text
 cloudflared or published port
            │
         router  ── .deploy/color.conf ("blue" or "green")
         │     │
 web-ui-blue   web-ui-green        (one running, the other stopped or starting)
   api, worker,  api, worker,
   scheduler,    scheduler,
   netkit        netkit
         │     │
     postgres, redis               (shared, single instance)
```

## Usage

Prerequisites: Docker with Compose 2.24+, Bash, and a `.env` with the production secrets
(`cp .env.example .env && ./scripts/generate-secrets.sh >> .env`).

```bash
./scripts/deploy.sh            # or: make deploy   — build and switch to the idle color
./scripts/deploy.sh rollback   # or: make rollback — switch back to the previous color (no build)
./scripts/deploy.sh status     # or: make deploy-status
```

A deploy:

1. starts PostgreSQL and Redis if needed;
2. builds the idle color's images (`helpmedev-*:blue` or `:green`) while the live color keeps serving;
3. starts the idle color, running migrations and the catalog/roadmap sync first;
4. smoke tests it on the internal network (`/healthz`, `/`, `/api/v1`, `/api/v1/health`);
5. points the router at it with a graceful `nginx -s reload`;
6. waits `DEPLOY_DRAIN_SECONDS` for in-flight requests, moves the scheduler, and stops the old color.

If step 3 or 4 fails, the new color is stopped, its logs are printed and the live color is left untouched.
Upgrading is `git pull && ./scripts/deploy.sh`.

## Exposure

- **Cloudflare Tunnel**: set `TUNNEL_TOKEN` in `.env` and the script adds `cloudflared`. The router publishes no
  port and answers as `web-ui`, so the tunnel's public hostname stays `http://web-ui:8080`.
- **Without the tunnel**: the router publishes `WEB_BIND:WEB_PORT` (default `0.0.0.0:8080`). Put your TLS reverse
  proxy in front of it, and use `WEB_BIND=127.0.0.1` when that proxy runs on the same host.

## Moving from the single-stack setup

Run `./scripts/deploy.sh` once. PostgreSQL and Redis keep their containers and volume. The first color starts next
to the running stack, the router takes over, and the old `web-ui`, `api`, `worker`, `scheduler`, `netkit` and
`migrate` containers are removed. Do not use `make prod-up` / `compose.prod.yaml` directly afterwards: it would start
a second copy of the application next to the colors.

## Writing changes that deploy safely

For a few seconds both releases run against the same database, cache and queue, and a rollback runs the previous
release against the new schema. Keep every change compatible with the release before it:

- **Migrations**: expand/contract. Add nullable columns or new tables, deploy, migrate the data, stop reading the old
  structure, and drop it in a later release. No renames or drops of something the previous release uses.
- **Cache**: when the shape of a cached payload changes, give its `CacheKey` a new namespace (`br.cep.v2`).
- **Jobs**: a queued job may be run by the other release's worker; keep its constructor and handling compatible.
- **API**: the browser may still run the previous web UI build (and its service worker) for a while; keep endpoints
  backward compatible or version them.

## Settings

| Variable | Default | Description |
|---|---|---|
| `TUNNEL_TOKEN` | empty | Enables `cloudflared` in the shared stack. |
| `DEPLOY_PROJECT` | `helpmedev` | Base Compose project name; colors are `<name>-blue` / `<name>-green`. |
| `DEPLOY_DRAIN_SECONDS` | `15` | Seconds the old color keeps running after the switch. |
| `DEPLOY_WAIT_TIMEOUT` | `300` | Seconds to wait for containers to become healthy. |

## Operations

- Logs: `docker compose -p helpmedev-blue logs -f api` (or `docker logs helpmedev-blue-api-1`).
- The router's own logs show every request with the client address: `docker logs -f helpmedev-router-1`.
- Deploys take a lock (`.deploy/lock`), so two cannot run at once.
- Free the disk space of replaced images with `docker image prune`.
- Back up the `helpmedev_postgres-data-prod` volume (for example with `pg_dump` from the `postgres` container).
