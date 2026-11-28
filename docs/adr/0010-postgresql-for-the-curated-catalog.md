# 0010. PostgreSQL for the curated Resources/Discover catalog

- Status: Accepted (supersedes the "no relational database" part of [ADR 0006](0006-no-relational-database-yet.md))
- Date: 2026-11-29

## Context

The Resources and Discover sections list curated external links (documentation, references, libraries, APIs,
projects) with localized descriptions, tags, filters, search and pagination. This is durable, structured,
queryable data — the trigger ADR 0006 named for introducing a database. There are still no accounts and no user
input is stored.

## Decision

- **PostgreSQL 18** on the internal `backend` network, with a named volume. In development it uses `trust`
  authentication (unreachable from the host); production requires `DB_PASSWORD`.
- One table, `external_resources`: UUIDv7 key, unique `slug`, `kind` (enum), localized `description` (jsonb,
  `en` required), `tags` (jsonb array with a GIN index for `@>` containment), optional repository and SPDX
  license, `featured`.
- **The catalog is content in Git.** `api/database/data/resources.json` is the source of truth; contributors
  change it through pull requests. `php artisan resources:sync` validates every entry and makes the table match
  (create/update/delete by slug) in one transaction, dispatching audited events only for real changes.
- A one-shot Compose service, `migrate`, runs `migrate --force --isolated` and `resources:sync` on every start;
  `api`, `worker` and `scheduler` start only after it succeeds.
- Read-only public endpoints: `GET /api/v1/resources` (section/kind/tag/q filters, pagination) and
  `GET /api/v1/resources/facets`. Descriptions are localized by `Accept-Language` with an English fallback.
- Query scopes live in a custom Eloquent builder (`App\Builders\ExternalResourceBuilder`), not on the model.
- The database is a **non-critical** dependency in readiness: tools keep working without it.

## Alternatives considered

- **Static JSON served by the web UI**: simplest, but search, filters and pagination would run client-side on
  the whole dataset and the API would not own the contract; it also does not scale to community growth.
- **An admin UI to edit entries**: needs authentication and moderation; Git pull requests already give review,
  history and attribution.
- **Per-attribute `set*` methods and events**: the architecture guide prescribes them for user-driven changes.
  Here every change comes from the sync, so one `ExternalResourceUpdated` event lists the changed attributes.

## Consequences

- API tests run against a real PostgreSQL database (`helpmedev_testing`, created by `infra/postgres/init-dev`
  in development and by a service container in CI).
- Backups: the table is fully reproducible from Git; the volume holds no data that cannot be re-synced.
