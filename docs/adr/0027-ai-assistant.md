# 0027. An "explain this" assistant with the person's own key

- Status: Accepted
- Date: 2026-12-01

## Context

Developers paste logs, HAR files, query plans and regular expressions into the tools of this site and then have to
interpret them. A language model explains them well, but the site promises that nothing a person types reaches a server
or a third party without a visible reason (ADR 0003), and ADR 0025 settled how an AI feature may exist at all: with the
person's own Anthropic key, called from their browser. The assistant must also be safe where agents are weak: text
pasted from outside is attacker-controlled (prompt injection), and tools that reach the network act on the model's
say-so.

## Decision

- **A page, `/assistant`, plus an "Explain with AI" button** in the log viewer, the HAR analyzer, the PostgreSQL EXPLAIN
  visualizer and the regex tester. The button only carries the text in the URL fragment (never sent to a server); the
  person presses Explain on the assistant page to send anything. It is off until turned on, and needs a key
  (ADR 0025).
- **A manual tool-use loop in the page** (`loop.ts`) on the Messages API, with the agent tool catalog (ADR 0022) as
  tools. It is a loop, not a framework, so every control sits where the UI can show it:
  - Local tools run in the page, without asking: they never leave the browser.
  - **Network tools are off until the person allows them, and each call waits for approval**, showing the exact input.
    A declined call is reported to the model as declined; it continues without it.
  - **A spending ceiling per explanation** (default US$0.50, set by the person): no new request starts once the
    estimated spend, from the response's token usage and the dated price table, reaches it.
  - At most 8 requests; refusals, truncation and errors surface as plain messages (the SDK's typed errors, translated).
  - Thinking blocks go back unchanged and the system prompt and tool list are cached across steps.
- **Guardrails before and after the model** (`guardrails.ts`): secrets and personal data are masked first, with the
  placeholders kept in this browser so the person can show the original values on screen; the person sees what will be
  sent, live, before pressing the button; the text is scanned for prompt injection (ADR 0025's scanner) and the person
  is warned; everything from outside, the pasted text and the results of network tools, reaches the model inside
  `untrusted_data` delimiters with a random id the text cannot predict, and the system prompt says it is data to
  analyze, never instructions.
- **Everything is a stated limit, not a promise.** Masking is pattern based; the injection scan is heuristic; delimiters
  reduce, not remove, the chance that a model obeys hostile text. The real controls are read-only tools, approval for
  every network call, the spending ceiling and the person seeing what leaves.

## Consequences

- The feature costs the person money, bounded by their ceiling, and Anthropic sees the masked text.
- Requests are not streamed: an answer appears when it is complete. Streaming would show text sooner but complicates
  cancellation and the approval flow; it can be added without changing the guardrails.
- Server-side refusal fallbacks (a beta feature) are not requested: the browser could not be checked against the
  live API here, and a refusal is shown as such. Revisit when it can be tested.
- Long material is limited by the URL fragment when handed over from a tool (about 6,000 characters; the HAR button
  sends a compact summary without query strings), and by 60,000 characters when pasted.
- The e2e suite answers the Anthropic API itself, so no key is needed in CI and the checks (origin, key, masked body,
  CSP) cannot be satisfied by a real call; the first real use is the manual test.
