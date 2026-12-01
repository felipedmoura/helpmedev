# 0019. Opt-in input history, stored only in this browser

- Status: Accepted
- Date: 2026-11-29
- Amends: [0010](0010-local-usage-personalization.md) (which said tool input is never stored)

## Context

Re-pasting the same payload, query or regex after a reload is the most common friction in a tool site. Remembering recent
inputs would remove it, but ADR 0010 promised that tool input is never stored, and people paste tokens and
production data into these tools. Any history therefore has to be something the user chooses, with clear limits.

## Decision

- **Off by default and per browser.** Nothing is recorded until the user turns on "Remember my recent inputs" (from the
  History button of a tool, or the privacy page). The choice and the entries live in `localStorage`
  (`helpmedev.history.v1`); nothing is sent to the API or any third party, and there is no server-side copy.
- **Turning it off deletes it.** Disabling history, "Clear history" and the privacy page's "Clear stored data" all remove
  every stored entry. The key is listed on the privacy page like every other thing the app keeps.
- **Bounded.** At most 10 entries per tool, 30 tools, 2,000 characters per entry (longer inputs are not recorded);
  duplicates move to the top. The oldest entries are dropped first.
- **Only deliberate input.** An entry is recorded after the user has changed the text and stopped typing for 1.5 s; the
  tool's own sample text is never stored.
- **Sensitive tools never record.** JWT decoder, TOTP, bcrypt and the hash generator (HMAC keys) are excluded in code
  (`state/history.ts`), whether or not history is on, because their inputs are credentials by nature. Tool *options*
  and shared links are unaffected (ADR 0013).
- **Untrusted on read.** Stored data is validated like any other: malformed or oversized data becomes an empty history,
  and failures to write are ignored.

## Consequences

- Anyone with access to the browser profile can read the saved inputs; the UI says so where history is enabled.
- Shared or public computers should leave it off, which is the default.
- The footer promise "No accounts. No tracking." stays true: this is local convenience data, never telemetry.
- Adding history to a tool means rendering `HistoryMenu` in its input pane and, if its input can be a credential,
  adding the tool id to the exclusion list.
- Tools with several input fields (the regex tester, the text diff) save them as one entry: a JSON array of strings
  (`packFields` / `unpackFields` in `state/history.ts`), so the same limits apply to the whole entry. `HistoryMenu`
  takes a `preview` function to summarize such an entry in its list.
