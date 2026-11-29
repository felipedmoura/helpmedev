# 0013. Shareable tool state lives in the URL fragment

- Status: Accepted
- Date: 2026-11-28

## Context

People want to send a colleague "this validator, with these options" or bookmark a configured generator. Tools
process data locally (ADR 0003) and there is no server-side state (ADR 0006), so the state has to travel with
the link itself.

## Decision

- Kit tools can serialize their state into the URL **fragment** (`#key=value&…`). Browsers never send the
  fragment to a server, so nothing reaches nginx, the API or any log.
- **Options** (and the quantity of generators) are shared by the "Copy link" button. Values equal to the default
  are omitted to keep links short.
- **Input** is shared only through a separate, explicit "Copy link with input" button, and only up to
  6000 characters. Input is never written to the URL automatically and the address bar is never updated while
  typing (so the history, screenshots and "copy URL" do not leak it).
- A fragment is untrusted input: unknown keys are ignored; selects accept only declared choices; numbers are
  clamped; dates must be ISO; text is capped; invalid values fall back to defaults. Implemented as pure
  functions in `Kit/share.ts` (`encodeShare`, `decodeShare`) and wired once into the five kit components
  (`useSharedState`, `ShareLink`), so every kit tool gets it without per-tool code.
- Reserved keys: `_n` (quantity) and `_i` (input). Option keys must not start with `_`.

## Consequences

- ~60 tools gain permalinks at no per-tool cost. Tools with their own UI (JSON formatter, regex tester…) adopt
  the same helpers when it makes sense.
- Links are not encrypted: whoever receives a link with input receives the input. The UI says so by having a
  separate button.
- Renaming an option key breaks old links (they fall back to defaults, never error).
- The nginx edge also serves `/opensearch.xml`, so browsers can add the catalog search (`/?q=`) to the address bar.
