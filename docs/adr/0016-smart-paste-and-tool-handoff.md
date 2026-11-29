# 0016. Smart paste and tool-to-tool handoff

- Status: Accepted
- Date: 2026-11-28

## Context

Developers chain tools: decode Base64, then format the JSON, then read the JWT inside. Copying and pasting between
tabs is friction, and finding the right tool for an unknown blob costs a search. Both can be solved without a
server and without storing anything (ADR 0003, ADR 0010).

## Decision

- `detectTools(text)` (`features/Tools/Detect/detect.ts`) is a pure, conservative classifier: JWT, JSON, SQL, XML,
  YAML, Pix BR Code, boleto, NF-e key, CPF/CNPJ, timestamps, colors, CIDR, cron, URL-encoded text, Base64. Ordinary
  search words never match.
- The command palette shows an "Open with this text" group when the typed or pasted text is recognized. Pasted
  multi-line text is kept whole (a single-line input would drop line breaks).
- Handoff reuses ADR 0013: the text travels in the URL fragment as `#_i=…`, which never reaches a server, up to
  6000 characters. Tools listed in `inputToolIds` read it (`useInitialInput` for custom tools, `useSharedState`
  and the Calculator for kit tools).
- Output panes of text transforms and of the JSON, Base64 and URL tools have a "Send to…" menu that opens another
  input-capable tool with that output, recognized formats first.
- Nothing is persisted: the handoff lives only in the navigation entry the user created.

## Consequences

- Adding a tool to the handoff = adding its id to `inputToolIds` and, if it has custom state, calling
  `useInitialInput()`. A test fails if a listed id does not exist.
- The text appears in the browser's address bar and history for that navigation, like any shared link.
