# 0010. Local-only usage personalization

- Status: Accepted; amended by [0019](0019-opt-in-input-history.md) (an opt-in, off-by-default input history); extended by [0033](0033-local-interest-model.md) (an interest profile for discovered content)
- Date: 2026-11-28

## Context

People return to the same few tools. The UI should shorten the path to them (pinned tools, recent tools,
a "most used" row, a command palette) without breaking the project's promises: no accounts, no tracking,
and tool input never leaves the browser (ADR 0003). There is no user model on the server (ADR 0006).

## Decision

- Personalization data lives **only in the browser** (`localStorage`, key `helpmedev.usage.v1`). It is never
  sent to the API or any third party, and there is no server-side event collection.
- Only two things are recorded: **a tool page was opened** (tool id, a per-day counter, last-used time) and
  **which tools the user pinned**. Tool input and output are never stored.
- Ranking is *frecency*: opens per day weighted by an exponential decay (half-life 7 days) over a 30-day
  window. Older buckets are deleted, tools that no longer exist are dropped on load, at most 50 tools are
  tracked and 8 pinned. Pure functions in `state/usage-rank.ts`; storage and React wiring in `state/usage.tsx`.
- Stored data is untrusted on read: anything malformed becomes an empty state. Writes are best-effort and
  never break the app (blocked or full storage). Other tabs are kept in sync through the `storage` event.
- Predictability: the navigation structure (categories, sections) is fixed and never reorders or hides
  tools. Adaptive content is confined to clearly labelled areas (**Pinned**, **Recent**, **Your shortcuts**
  on the home page, and the command palette). Users can unpin tools and clear the history at any time;
  clearing keeps pins because they are explicit choices.

## Consequences

- Personalization is per browser and per device; it does not follow the user across devices. Accepted:
  syncing would need accounts and server-side storage, which contradicts the no-tracking promise.
- The footer promise ("No accounts. No tracking.") stays true. If a future feature needs server-side usage
  data, it needs a new ADR, explicit consent and a privacy review.
