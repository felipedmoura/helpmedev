# 0033. Personalization from a profile that never leaves the browser

- Status: Accepted; extends [0010](0010-local-usage-personalization.md)
- Date: 2026-12-01

## Context

With discovered content (ADR 0031) there is a lot more to read than anyone wants to scroll, and people care about
different things: one reads security advisories, another follows AI agents. A feed ordered the same way for everybody
wastes their time; a feed ordered by a profile kept on a server breaks the promise this site makes ("No accounts. No
tracking.", ADR 0003 and 0010) and would need consent, retention rules, export and deletion (LGPD) for data nobody
needs us to hold.

## Decision

- **The profile lives in the browser and nowhere else.** Two `localStorage` keys: `helpmedev.activity.v1` (what
  happened) and `helpmedev.personalization.v1` (whether it is on, and the topics a person follows or muted). The server
  never receives either and ranks nothing per person; it serves the same public, cacheable feed to everyone.
- **What is recorded is minimal.** The kind of action (tool opened, item opened, topic explored, resource starred,
  recommendation followed) and the *topics* involved, with a timestamp. Never a search term, a URL, a title, a tool's
  input or an identifier. At most 500 actions for 90 days; stored data is untrusted on read (unknown, forged, future
  or ancient entries are dropped). There is no visitor id, so there is nothing to pseudonymize.
- **The model is explainable arithmetic.** For each of the 17 topics: score is the sum of action weights (tool 1, topic
  1.5, item 2, recommendation 2.5, star 3) each halving every 14 days, so recent behavior counts more than old;
  confidence is `1 - e^(-evidence/5)`; origin is *explicit* or *inferred*; the last interaction is kept. Following a
  topic sets a floor (about three opened items) that does not fade and makes it fully confident; muting scores it 0
  and hides everything about it. Explicit choices always beat inference, and a person is never forced into one persona:
  every topic has its own independent score.
- **Ranking is local.** "For you" fetches the last two weeks (one request, the same as anyone's) and orders them in the
  browser by `quality x recency (3-day half-life) x (1 + interest match)`, at most three items per source up front, and
  says why ("Because you follow or read about ..."). With no signal it is the best recent content, not an empty page.
  The home page suggests tools in a clearly labelled row only when there is a real interest, and never repeats shortcuts.
- **Predictable by construction.** "For you" is an explicit choice, never the default; navigation, categories and the
  structure of every page are identical for everyone; adaptive content stays inside labelled areas (ADR 0010).
- **Controls.** Follow or mute any topic; reset the profile (activity and choices) at any time; turn personalization off
  (nothing is recorded, nothing is reordered, "For you" is hidden) in the panel or on the privacy page, which also
  shows how much is kept and lists both keys; "Clear stored data" removes them with everything else.

## Alternatives considered

- **Server-side events and profiles with a pseudonymous visitor id.** Cross-device and enables aggregate analytics, but
  turns a tool site that promises not to track into one that does, needs consent, retention and deletion machinery and
  makes a database of behavior worth stealing. Rejected for now; aggregate "trending" is already computed from the
  content itself, not from visitors.
- **Opt-in aggregate counters.** Possible later for popularity signals; nothing here depends on it.
- **An LLM that classifies people.** Opaque, unnecessary and not explainable.

## Consequences

- The profile is per browser and per device and does not follow a person around. Accepted, as in ADR 0010.
- There is no way to measure what personalization achieves across visitors. Quality of recommendations is judged with
  tests of the ranking behavior and by the controls being easy to use, not by tracking.
- Learn and Workbench experiences (planned) will reuse the same interest model and controls.
