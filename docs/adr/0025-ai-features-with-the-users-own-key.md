# 0025. AI features with the person's own Anthropic key

- Status: Accepted
- Date: 2026-11-30

## Context

Some useful features need a language model: exact token counts (Claude's tokenizer is not public) and, later, an
assistant that explains a log or a query plan. HelpMeDev has no accounts and promises that nothing a person types
reaches a server it runs or a third party without a visible reason (ADR 0003, the privacy page, an end-to-end test
that fails on any third-party request). Paying for the model ourselves would need accounts, abuse controls and a
data-processing story; proxying it through our server would put prompts in front of us.

## Decision

- **Bring your own key.** The person enters an Anthropic API key. The browser calls `api.anthropic.com` directly with
  the official SDK (`dangerouslyAllowBrowser`, the documented switch for exactly this case: the key belongs to the
  person using the page). HelpMeDev's server never sees the key or the text, and usage is billed to the person.
- **Key storage.** `sessionStorage` by default (gone when the tab closes); `localStorage` only if the person ticks
  "Remember on this device", with a warning. The key is listed on the privacy page and "Clear stored data" removes it
  from both. Settings (model, assistant opt-in, budget) are separate and hold no secret.
- **Nothing is sent until a button says so.** Every action that calls Anthropic sits next to a "Sends to Anthropic"
  badge; opening a page or typing never makes a request. The e2e privacy sweep keeps passing because it never presses
  those buttons.
- **CSP.** `connect-src` gains exactly one origin, `https://api.anthropic.com`. `script-src` stays `'self'`, so the
  SDK is bundled and loaded on first use, never from a CDN. The wider the CSP, the more it relies on the rest of the
  app staying free of XSS; the origin is a first-party API and carries no scripts.
- **Errors** are mapped to translated messages with the SDK's typed exception classes, not string matching.
- **No key, no feature.** Without a key every tool keeps working: the token counter falls back to an offline
  estimate, shown as such with a likely range.
- **Pricing** comes from one dated table (`web-ui/src/utils/llm/pricing.ts`) shared with the benchmark; costs are
  always labeled estimates.

## Consequences

- A malicious script on the page could read a remembered key. The mitigations are the strict CSP, no `eval`, no
  third-party code, a session-only default and a clear warning; people who cannot accept the risk can use the
  estimates only, or run the open-source CLI and benchmark locally.
- The privacy page and the product copy now say that AI features, and only they, talk to a third party, with the
  person's key.
- Future AI features (the assistant, ADR 0027) reuse this key handling instead of adding another.
