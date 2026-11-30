# 0023. Zero-downtime deploys with blue-green colors behind a router

- Status: Accepted
- Date: 2026-11-30

## Context

`docker compose -f compose.yaml -f compose.prod.yaml up -d --build` recreates `api` and `web-ui` in place: the site
is unavailable while the new containers start and become healthy, typically 10–30 seconds per deploy. A self-hosted
instance should be updatable at any time without dropped requests, without an orchestrator (Kubernetes, Swarm) and
without changing how the simple production setup works for people who do not need it.

## Decision

- **Two colors, one shared tier.** The application (`web-ui`, `api`, `worker`, `scheduler`, `netkit`) runs as two
  Compose projects, `<name>-blue` and `<name>-green` (`deploy/blue-green/compose.color.yaml`). PostgreSQL, Redis, a
  router and, optionally, `cloudflared` run once in the base project (`deploy/blue-green/compose.shared.yaml`), so the
  database volume of the single-stack setup is reused as is.
- **The router is a plain nginx** that proxies everything to `web-ui-<active color>` and resolves it per request
  through Docker's DNS. The active color lives in `.deploy/color.conf` (git-ignored). Switching rewrites that file and
  runs `nginx -s reload`: old workers finish in-flight requests, new workers use the new color.
- **`scripts/deploy.sh`** builds the idle color (images tagged `:blue` / `:green`), starts it next to the live one
  (the `migrate` one-shot runs first), smoke tests it on the internal network, switches, drains the old color, moves
  the scheduler, then stops the old color. Any failure before the switch stops the new color and leaves the live
  one untouched. `rollback` switches back to the stopped color with its own images, without building.
- **Isolation.** Each color keeps its own `backend` network for `web-ui → api`, so colors never reach each other;
  only `api`, `worker`, `scheduler` and `migrate` join the shared data network. The web UIs publish no port and sit on
  the internal `apps` network with the router only, which is why they may trust the router's `X-Real-IP`. Behind the
  tunnel, the router answers as `web-ui` on the edge network, so the tunnel's public hostname is the same in both
  setups, and it trusts `CF-Connecting-IP` because only `cloudflared` can reach it.
- **One scheduler at a time.** The new color's scheduler starts after the old one stopped. Workers of both colors
  may consume the shared queue during the overlap.
- The single-stack setup (`compose.prod.yaml`, optionally with `compose.tunnel.yaml`) stays supported and unchanged.

## Consequences

- During a deploy both colors run against the same database and cache. Every change must therefore work with the
  previous release running next to it:
  - Migrations are expand/contract: add columns/tables in one release, stop using the old ones, drop them in a later
    release. Never rename or drop something the live release still reads in the same release.
  - Cached payloads are plain arrays (`serializable_classes` is off). When a payload's shape changes, change its
    `CacheKey` namespace (e.g. `br.cep` → `br.cep.v2`) instead of reading old entries with new code.
  - Queued jobs must stay compatible for one release (the old worker may run a job dispatched by the new code).
- A rollback runs older code against the newer schema, which the expand/contract rule keeps valid. It also re-syncs
  the catalog and roadmap from the older release's files.
- The idle color's stopped containers and images use disk space; old images become dangling after rebuilds
  (`docker image prune`).
- Changing the router's or `cloudflared`'s service definition recreates that container: a short interruption, unlike
  router config changes (`router.conf`), which the next deploy applies through a reload.
- Memory peaks at roughly twice the application's footprint during a deploy.
