# 0022. One agent tool catalog, served through WebMCP, MCP over stdio and MCP over HTTP

- Status: Accepted
- Date: 2026-11-29

## Context

AI agents and coding assistants already use developer tools like ours, but only by reading pages or guessing
REST payloads. The operations are deterministic, typed and tested (ADR 0012, ADR 0018), which makes them good
tools for models, provided an agent can discover them, read their schemas, call them and recover from errors
without parsing HTML. Two standards cover this: **MCP** (revision 2026-07-28, stateless Streamable HTTP and stdio)
for editors and agent runtimes, and **WebMCP** (W3C Web Machine Learning CG draft, `document.modelContext`) for
agents built into the browser. The project's constraints still apply: input stays local unless the network is
needed (ADR 0003), there are no accounts and nothing about users is stored.

## Decision

- **One catalog** in `web-ui/src/features/Agents/`: local tools (34 at the time of this decision) plus 6 network tool descriptors, each with a
  stable snake_case name, an LLM-oriented description (what, when, limits), JSON Schema 2020-12 input and output,
  annotations (`readOnlyHint`, `idempotentHint`, `openWorldHint`, `untrustedContentHint`), examples and the id of
  the matching web tool. Tools wrap the existing pure functions; no logic is duplicated.
- **One envelope** for every transport: `{ ok, tool, data }` or `{ ok: false, tool, error: { code, message, hint,
  details } }`, with stable codes (`invalid_input`, `unprocessable`, `rate_limited`, `unavailable`…), JSON Pointer
  details and a recovery hint. Input is validated by a small dependency-free validator for the schema subset the
  catalog uses (closed objects, so typos are errors, not silently ignored).
- **WebMCP**: `WebMcpBridge` registers the tools with `document.modelContext.registerTool()` (falling back to the
  `navigator.modelContext` alias of early previews) and unregisters them through an `AbortSignal`. The catalog is
  loaded lazily and only when the browser supports WebMCP. Two page tools (`list_web_tools`, `open_web_tool`) let an
  agent reach any of the web tools and show one to the person. Local tools are on by default; **tools that send
  input to the server are off until the person allows them** on `/agents`. The page shows an in-memory log of calls
  in the tab (tool, time, outcome; never inputs or results).
- **MCP over stdio**: `npx @helpmedev/core mcp` serves the local tools, two resources (`helpmedev://guide`,
  `helpmedev://catalog`) and four workflow prompts. It answers both eras: `server/discover` and per-request `_meta`
  (2026-07-28) and the `initialize` handshake (2025-11-25, 2025-06-18, 2025-03-26). `helpmedev tools` and
  `helpmedev call <tool> '<json>'` give shell agents the same tools without MCP.
- **MCP over HTTP** in the API: `POST /api/v1/mcp` serves the network tools (DNS, reverse DNS, RDAP, HTTP
  inspection, CEP, CNPJ). Stateless (no sessions; GET is 405); it enforces `MCP-Protocol-Version`, `Mcp-Method` and
  `Mcp-Name` against the body, validates `Origin` and answers JSON-RPC errors from the central exception renderer.
  Each tool runs the REST route's FormRequest, Service and Resource, so validation, caching, audit events and output
  are identical, and it consumes the **same rate-limit counter** as its REST route. `McpToolCalled` is audited with
  tool, outcome and duration only.
- **Discovery files** generated at build time (and served by the dev server): `/agent-tools.json` (catalog with
  schemas and transports) and `/llms.txt` (site, guide, every agent tool and every web tool).

## Security

- Every tool is read-only; none changes state anywhere. Network tools keep their SSRF guards (ADR 0017).
- Least privilege: server tools are opt-in for browser agents; local MCP never reaches the network.
- Prompt injection: network results are marked `untrustedContentHint` (WebMCP) and their descriptions, the server
  instructions and the guide tell models to treat them as data. Prompt arguments are quoted, never interpreted.
- Authentication: the endpoint is public like the REST API (anonymous, rate limited per IP, nothing stored), so a
  token would protect nothing on the public site. Private deployments set `MCP_TOKEN` to require a bearer token.
  OAuth for MCP is not implemented because there are no accounts to authorize.

## Alternatives considered

- **A chatbot inside the app**: needs a model provider, sends input to a third party and duplicates what the
  person's own agent already does. Rejected for now; agents bring their own model.
- **One MCP server for everything on the API**: local tools would then send input to the server, against ADR 0003.
- **An MCP SDK**: adds dependencies for a small, stable surface; the hand-written handlers are tested per method.
- **A2A**: HelpMeDev offers tools, not an autonomous agent with tasks; MCP is the right fit.
- **OpenAPI only**: kept for the REST API, but it carries no tool semantics (when to use, hints, annotations).

## Consequences

- Adding an agent tool = one definition next to its domain in `Agents/tools/`; tests require a valid example that
  succeeds, a description and a registered web tool. A network tool also needs its `McpTool` class in the API.
- Network tool names and input schemas exist twice (TypeScript descriptor and PHP definition), like the mirrored
  enums; both sides are covered by tests.
- WebMCP is a draft; the bridge follows the current API and degrades to nothing when it is absent.
