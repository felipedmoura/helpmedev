# 0002. Monorepo with Laravel as the only public backend

- Status: Accepted
- Date: 2026-11-28

## Context

The platform has a web UI, an API and (potentially) specialised services in other languages. Contributors
should be able to run and change everything with one checkout, and the public attack surface should stay small.

## Decision

- One repository: `api/` (Laravel), `web-ui/` (React), `services/<name>/` (independent services),
  `docs/`, `infra/` and root Compose files.
- The **API is the only backend reachable by clients**. Internal services live on internal Docker networks
  and are called by the API only, never by the browser.
- Services communicate over **HTTP/JSON with an OpenAPI contract** stored next to the service
  (`services/<name>/api/openapi.yaml`). Synchronous calls have explicit timeouts and map failures to
  well-defined API errors.
- No message broker, gRPC or service mesh until a concrete need appears (see "Alternatives").

## Alternatives considered

- **gRPC between API and services**: stronger typing, but adds code generation to three toolchains for one
  low-traffic call. HTTP/JSON with OpenAPI is enough and debuggable with curl.
- **Browser calling services directly**: would expose every service publicly and duplicate rate limiting,
  CORS, localization and error formatting.
- **Separate repositories**: more ceremony for contributors and atomic changes across UI/API become harder.

## Consequences

- Cross-cutting concerns (rate limiting, validation, localization, error envelope, audit) live in one place.
- Adding a service means adding a Compose service on the `services` network, a client in
  `api/app/Http/Integrations/<Service>/`, and an ADR justifying it.
