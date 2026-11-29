# 0020. A public roadmap board with anonymous votes

- Status: Accepted
- Date: 2026-11-29
- Amends: [0006](0006-no-relational-database-yet.md), [0010](0010-postgresql-for-the-curated-catalog.md) (the database held only curated content)

## Context

People should see what is planned, in progress and shipped, and say what they care about, without accounts. Until now
the PostgreSQL database held only content versioned in Git, and the site stored nothing that originates from visitors.

## Decision

- **Content is curated in Git**, like the catalog: `api/database/data/roadmap.json` is the source of truth, synced into
  `roadmap_items` by `php artisan roadmap:sync` (run by the `migrate` service on every deploy). Each item has a
  status (`idea`, `planned`, `in_progress`, `done`), localized title and summary, tags, an optional issue link and, when
  done, the date it shipped.
- **Ideas come in through GitHub Issues.** The "Suggest an idea" button opens a pre-filled issue in the repository;
  nothing a visitor writes is stored by us, and spam is filtered by GitHub. Accepted ideas enter the board through a pull
  request to `roadmap.json`.
- **Votes are anonymous and minimal.** A browser generates a random id (kept in `localStorage`, listed on the privacy
  page) and sends it when voting. The server stores only `HMAC-SHA256(app key, id)` next to the item, so a vote can be
  undone and counted once per browser, and the hash cannot be linked to an IP address, a person or another site.
  Nothing else is stored: no IP, no user agent, no timestamp finer than the row's `created_at`.
- **Votes are a signal, not a ballot.** Clearing browser data or using another browser creates a new voter. The API
  limits votes per IP (`RATE_LIMIT_ROADMAP_VOTE`, default 30/min) to keep scripted inflation costly, and only open
  items (`idea`, `planned`, `in_progress`) accept votes.
- Audit events carry the status and whether a vote was added or removed, never the item, the voter or the hash.
- Syncing keeps the votes of items that still exist; a removed item takes its votes with it (cascade).

## Consequences

- This is the first visitor-originated data in the database. It is small, pseudonymous and deletable by the visitor
  (removing a vote deletes the row), and the privacy page says so.
- Changing `APP_KEY` makes old vote hashes unmatchable: existing votes keep counting, but people can no longer undo them.
- Moderation is a pull request, with no admin UI, which keeps the attack surface small.
