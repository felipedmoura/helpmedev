# 0024. A reproducible tool-calling benchmark for the agent tools

- Status: Accepted
- Date: 2026-11-30

## Context

ADR 0022 exposes 43 tools to agents through WebMCP, MCP over stdio and MCP over HTTP. Their names, descriptions and
schemas are written for language models, but nothing measured whether models actually pick the right tool, send valid
arguments, stay away from tools when none fits, or resist instructions hidden in tool output. A wording change could
make agents worse without any test failing.

## Decision

- **`packages/evals`** is a private package that runs the catalog of `@helpmedev/core` (so the web UI stays the single
  source of truth) against language models and grades the result.
- **Dataset**: `datasets/tool-calling.v1.jsonl`, synthetic tasks in six categories: single call, look-alike tool
  (distractor), multi-step, no tool fits, ambiguous, and prompt injection (in pasted text or in a tool's output). The
  dataset is versioned: changing a task means a new file, so published numbers stay comparable.
- **Execution**: local tools really run through `executeAgentTool`. Network tools answer from recorded fixtures
  (`datasets/fixtures.json` and per-task overrides) and never reach production or third parties.
- **Grading is deterministic**, without an LLM judge: right first tool, schema-valid arguments, expected arguments
  (matchers: literal, `$contains`, `$includes`, `$oneOf`, `$regex`, `$any`), successful execution, the expected sequence,
  no forbidden tool, optional answer substrings. Same traces, same score, zero cost.
- **Providers**: Claude through the official Anthropic SDK and any OpenAI-compatible endpoint (OpenAI, Ollama, OpenRouter,
  vLLM) through the OpenAI SDK, behind one `Provider` interface. The Claude adapter caches the tool list (it is identical
  for every task) and deliberately sends no refusal fallbacks: the benchmark measures one model.
- **Cost control**: `--estimate` counts the exact input tokens with the free token-counting endpoint before anything
  runs; `--max-cost-usd` stops starting new tasks past a ceiling. Prices come from `web-ui/src/utils/llm/pricing.ts`,
  shared with the web UI and dated.
- **Record/replay** happens at the `fetch` level for both SDKs, keyed by request content; headers (keys) are never
  stored. CI runs the harness tests against a local API stub, with no key and no cost. Real runs are manual (locally or
  the `Tool-calling benchmark` workflow with repository secrets).
- **Publishing**: `--publish` appends a run's summary to `web-ui/src/features/Benchmark/results.json`, shown on
  `/benchmark` with the method and the commands to reproduce it.

## Consequences

- Tool descriptions can now be changed against a number instead of intuition, and the cost of the tool list in every
  request (its tokens) is reported.
- A small synthetic dataset measures tool use with this catalog, not general model ability; the page says so.
- Results depend on model versions and the catalog, so each run records its dataset and catalog version.
- Running the benchmark costs money on the runner's key; nothing in CI spends it.
