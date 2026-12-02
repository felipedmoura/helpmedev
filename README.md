# HelpMeDev

**Developer tools that run in your browser, built for Brazil, usable by AI agents.**

[![CI](https://github.com/felipedmoura/helpmedev/actions/workflows/ci.yml/badge.svg)](https://github.com/felipedmoura/helpmedev/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Live](https://img.shields.io/badge/live-helpmedev.com.br-2ea44f)](https://helpmedev.com.br)

**Try it: <https://helpmedev.com.br>**. No sign-up, no tracking, installable and offline-capable.

![Paste a JWT into the command palette and HelpMeDev opens the JWT decoder](docs/assets/demo.gif)

HelpMeDev gathers 100+ small utilities developers reach for every day — formatters, encoders, generators, validators and
network tools — behind one fast, accessible, multilingual interface (English, Português, Español, Français).

## Why this one

- **Private by design, and provable.** Tools process your input locally. The few that need a server say so, and an
  end-to-end test fails if a local tool makes any API or third-party request. Even personalization stays in your
  browser: the server ranks nothing per person.
- **Built for Brazil.** CPF, CNPJ (including the new alphanumeric format), Pix BR Code, boleto, NF-e/CT-e, CEP, RENAVAM,
  CNH and more: generate, validate, decode. Hard to find done well elsewhere.
- **Always something new.** It finds releases, security advisories, articles, open-source projects and research on its
  own from public APIs and feeds, deduplicated, classified and always linked to the original. Nobody feeds it by hand.
- **Agent-ready.** The same tools are exposed over MCP and WebMCP with JSON Schemas:
  `claude mcp add helpmedev -- npx -y @helpmedev/core mcp`.
- **Use it anywhere.** Web, CLI (`npx @helpmedev/core`), TypeScript library and a plain-PHP Laravel package.

## Tools

| Tool | Category | Runs |
|---|---|---|
| JSON Formatter — pretty-print, minify, sort keys, exact numbers, error positions | Formatters | Browser |
| Base64 Encoder / Decoder — UTF-8, URL-safe alphabet | Encoders | Browser |
| Decode anything — peels Base64, hex, URL encoding, gzip/zlib, JWT and JSON layers automatically | Encoders | Browser |
| URL Encoder / Decoder — component or full URL, query breakdown | Encoders | Browser |
| UUID Generator — v4 and time-ordered v7, bulk | Generators | Browser |
| Timestamp Converter — Unix s/ms, ISO 8601, HTTP date, local and relative time | Converters | Browser |
| Regex Tester — live highlighting, groups, replace; runs in a Web Worker with a timeout | Text | Browser |
| JWT Decoder — header, payload, exp/nbf status (no signature verification) | Security | Browser |
| Hash Generator — MD5, SHA-1/256/384/512, HMAC, files up to 128 MB, checksum verification | Security | Browser |
| Developer converters — YAML ⇄ JSON, CSV ⇄ JSON, JSON → TypeScript/Zod/Go/PHP/Python types, escape/unescape (HTML, JS, JSON, regex, SQL, shell…), XML and SQL formatters, identifier case and slugs | Converters, Formatters, Encoders, Text | Browser |
| PostgreSQL EXPLAIN visualizer — text or JSON plans, own time per node, bad estimates, Seq Scans, sorts on disk and what to do | Formatters | Browser |
| Log viewer — JSON lines (slog, pino, Monolog), laravel.log and logfmt with levels, fields, stack traces, filters and top messages | Formatters | Browser |
| Developer utilities — text diff (with JSON key sorting and patch output), JSONPath tester, cron explainer with next runs, color converter with WCAG contrast, number base and data size converters, chmod and CIDR/subnet calculators, ULID, NanoID and KSUID generators | Text, Formatters, Converters, Network, Generators | Browser |
| HAR analyzer — waterfall, filters, slowest/largest requests, errors and a sanitized copy (no cookies or auth headers) to share | Network | Browser |
| DNS Lookup — A, AAAA, CNAME, MX, NS, TXT; Reverse DNS (PTR) with forward confirmation | Network | Server (API → netkit) |
| Domain registration lookup (RDAP) — registrar, status, creation/expiry, name servers and DNSSEC | Network | Server (API → netkit → registry) |
| CEP and CNPJ lookups — address of a CEP; public Receita Federal record of a CNPJ (numeric or alphanumeric): status, CNAE, address, Simples/MEI, partners. Via BrasilAPI, cached | Validators | Server |
| HTTP inspector — redirect chain, response headers, missing security headers and TLS certificate of any public URL | Network | Server (API → netkit) |
| Email authentication check — SPF, DMARC and DKIM records read through the DNS API and explained in plain language | Network | Server (API → netkit) |
| Brazilian document generators — CPF, CNPJ (incl. alphanumeric), RG, CNH, PIS/PASEP, RENAVAM, voter ID, state registration (26 UFs), civil certificates, CEP, bank accounts, cards | Generators | Browser |
| docker run ⇄ Compose converter, reporting what has no equivalent | Converters | Browser |
| Semver range calculator for npm and Composer (^, ~, ranges, ||, prereleases) | Converters | Browser |
| Sensitive data redactor — tokens, keys, passwords, e-mails, IPs, cards, CPF/CNPJ and phones masked with stable placeholders | Security | Browser |
| JSON Schema generator (draft 2020-12, formats, nullable fields) and validator with the path of every error | Validators | Browser |
| Laravel kit — CREATE TABLE (MySQL/PostgreSQL/SQLite) or sample JSON → migration, Eloquent model, FormRequest, API Resource and Factory | Converters | Browser |
| cURL converter (fetch, axios, Python, Laravel Http, Go), CSP analyzer, HTTP status code reference, bcrypt hash and verify, CPF/CNPJ/CEP batch mask | Converters, Security, Network, Text | Browser |
| QR code generator (SVG/PNG), TOTP/2FA code generator with otpauth URI and QR, business days, add business days and Brazilian national holidays (Easter-based) | Generators, Security, Dates | Browser |
| Pix BR Code generator (with QR code, PNG/SVG) and decoder (CRC16), boleto validator (bank and utility), NF-e/CT-e access key validator and generator, CNS (SUS card) validator and generator | Generators, Validators | Browser |
| NF-e / NFC-e / CT-e XML viewer — parties, items, taxes, totals, protocol and consistency checks (key, totals, environment) | Validators | Browser |
| Test-data generators — people, companies, resumes, names, nicknames, vehicles, license plates, passwords, random numbers, number draw, Lorem Ipsum, images, fancy letters | Generators | Browser |
| Validators — CPF, CNPJ, RG, CNH, PIS/PASEP, RENAVAM, voter ID, state registration, certificates, bank accounts, credit cards (Luhn + brand) | Validators | Browser |
| Invisible character detector — zero-width, odd spaces, direction marks, control characters, look-alike letters and ASCII hidden in Unicode tag characters, with a cleaned copy | Text | Browser |
| LLM toolkit — token and cost counter (offline estimate, or exact with your own Anthropic key), tool definition converter (Anthropic, OpenAI, MCP, JSON Schema) with a linter, structured output validator, prompt injection scanner | AI & LLMs | Browser (exact count: your browser → Anthropic) |
| Text functions — sort, counters, word occurrences, text to HTML, cut, split, character info, reverse, case, number in words, remove accents, `\n` replace, spell checker, custom letters, symbols | Text | Browser |
| Math — online calculator, percentage, rule of three, remainder, GCD, LCM, factorization, Roman numerals | Math | Browser |
| Geometry — areas of 13 plane shapes (circle, square, rectangle, triangle, polygons, rhombus, trapezoid, ellipse, annulus, sector…) | Geometry | Browser |
| Time zone converter — one moment in many zones, offsets, daylight-saving time and day changes | Dates | Browser |
| Dates — days between dates, add and subtract days/weeks/months/years | Dates | Browser |

Plus **Resources** (curated documentation and references) and **Discover**: a feed of what is new, found automatically
(below), and a curated directory of libraries, frameworks, public APIs and projects, searchable and filterable, with
the directory maintained in Git.

And the **Workbench**: a curated index of cheat sheets, specifications, online playgrounds and command-line
references to use while working. Every entry links to its original source (nothing is copied) and states the content's
license when it has one.

## What is new, found automatically

Discover is not edited by hand. [39 sources](docs/guides/content-sources.md) (project and vendor blogs, release feeds,
the GitHub Advisory Database and repository search, Hacker News, Dev.to, Stack Overflow, Hugging Face...) are read on a
schedule through official APIs and feeds, with no API key required
([ADR 0031](docs/adr/0031-automated-content-ingestion.md)):

- **Honest by construction.** Every item links to its original page and shows which sources mentioned it. Summaries are
  the source's own words, never generated; a date is shown only when the source gave one.
- **Deduplicated and classified.** The same story on several sources is one item; topics and technologies come from
  explainable rules (`taxonomy.json`), not a black box. An LLM is optional and not required for anything.
- **Resilient.** A failing source backs off on its own and never affects the others. Items the rules are unsure about
  wait for review instead of being published.
- **Yours to shape.** *For you* reorders the feed by what you follow or read about, computed only in your browser; follow,
  mute, reset or turn it off at any time ([ADR 0033](docs/adr/0033-local-interest-model.md)).
- **Learn.** `/learn` gathers, for a language or framework, what to learn first and next (from the taxonomy), curated
  documentation and the best recent reading: nothing written by hand, so it grows with the sources.
- **Open to agents.** `GET /api/v1/content` and MCP tools (`content_search`, `content_topics`, `content_technology`, `content_sources`).
- **Operable from a terminal.** `php artisan content:status` shows every source, its health and the last 24 hours.

Add a source with one entry in `api/database/data/content-sources.json`, or a new kind of source with one class
([connector guide](docs/guides/adding-a-content-connector.md)).

## Beyond the tools

- **Shareable state.** "Copy link" keeps a tool's options (and, only if you ask, its input) in the URL fragment, which
  never reaches a server ([ADR 0013](docs/adr/0013-shareable-tool-state-in-the-url-fragment.md)).
- **Smart paste and handoff.** Paste a JWT, JSON, cron, Pix code… into the command palette (`Ctrl/⌘ K`) and it offers the
  right tool; outputs have a "Send to…" menu ([ADR 0016](docs/adr/0016-smart-paste-and-tool-handoff.md)).
- **Public roadmap.** A clean board of ideas, planned, in-progress and shipped work at `/roadmap`, with anonymous votes and a
  button to suggest ideas through GitHub Issues ([ADR 0020](docs/adr/0020-roadmap-board-and-anonymous-votes.md)).
- **Files.** Drop or open text files into inputs; hash files up to 128 MB.
- **Optional history.** Off by default: turn it on to keep your recent inputs per tool, saved only in this browser and
  never for credential tools ([ADR 0019](docs/adr/0019-opt-in-input-history.md)).
- **Works offline** after the first visit, and is installable ([ADR 0015](docs/adr/0015-offline-first-service-worker.md)).
- **Shortcuts.** `Ctrl/⌘ Enter` regenerates, `Ctrl/⌘ Shift C` copies the result, `/` or `Ctrl/⌘ K` opens search.
- **Privacy you can check.** The [privacy page](web-ui/src/features/Privacy/PrivacyPage.tsx) (`/privacy`) lists what is
  stored in your browser and can clear it, and an end-to-end test fails if a local tool makes any API or third-party
  request.
- **Search-friendly.** Every route is prerendered in English and Portuguese (`/pt/...`) with its own title, description,
  `hreflang` and structured data ([ADR 0014](docs/adr/0014-build-time-seo-prerender.md),
  [ADR 0030](docs/adr/0030-locale-prefixed-urls-for-seo.md)).

## Use it from an AI agent

Humans and agents use the same tools. More than 40 of them are exposed to agents with JSON Schemas, a predictable
`{ ok, data | error }` envelope and recovery hints ([guide](docs/guides/agents.md),
[ADR 0022](docs/adr/0022-agent-tools-webmcp-and-mcp.md)):

- **WebMCP** — browser agents discover the tools of every page through `document.modelContext`, with no screen
  reading. Tools that send input to the server stay off until you allow them on `/agents`, which also shows the calls
  made in the tab.
- **MCP over stdio** — every local tool, resources and workflow prompts on your machine, offline:
  `claude mcp add helpmedev -- npx -y @helpmedev/core mcp`.
- **MCP over HTTP** — DNS, reverse DNS, RDAP, HTTP inspection, CEP and CNPJ at `POST /api/v1/mcp` (stateless
  2026-07-28 revision, older clients via `initialize`), sharing validation, cache, audit and rate limits with the REST API.
- **Machine-readable** — `/agent-tools.json` (catalog with schemas) and `/llms.txt`, generated at build time.

## Use it from code or the terminal

The same validated logic as the web tools is available as a package and a CLI, built from this repository
([ADR 0018](docs/adr/0018-core-package-and-cli.md)):

```bash
npx @helpmedev/core cpf generate --count 5
npx @helpmedev/core pix decode "000201…"
npx @helpmedev/core cron "*/15 9-17 * * 1-5" --count 3
npx @helpmedev/core call cidr_calculate '{"cidr":"10.0.0.0/22"}'   # any agent tool, JSON in and out
```

```ts
import { isValidCnpj, buildPix, businessDaysBetween } from '@helpmedev/core';
```

See [packages/core](packages/core/README.md). Build it with `make core`.

**Laravel without Node:** [`helpmedev/laravel`](packages/laravel/README.md) brings the Brazilian document rules,
generators and formatters to PHP (`new Cpf`, `new Cnpj`, `Cpf::generate()`…), in plain PHP
([ADR 0029](docs/adr/0029-native-laravel-package.md)).

## Quick start

Requires Docker with Compose v2.

```bash
docker compose up -d --build
```

Open http://localhost:5173 (web UI) — the API answers on http://localhost:8000/api/v1.
`make help` lists shortcuts for tests, linting and E2E.

Production: see [docs/guides/getting-started.md](docs/guides/getting-started.md#production). Set `VITE_SITE_URL` at build
time to get canonical links and `sitemap.xml`.
Deploys without downtime: `./scripts/deploy.sh` (blue-green, see
[docs/guides/blue-green-deployment.md](docs/guides/blue-green-deployment.md)).

## Architecture

```text
browser → web-ui (React SPA, nginx) → api (Laravel) → netkit (Go, internal)
                                          ↘ redis (cache, queue, rate limits)
                                          ↘ postgres (curated catalog)
```

- **web-ui** — React 19 + TypeScript + Vite + Tailwind 4. Tool registry, client-side processing, i18n.
- **api** — PHP 8.5 + Laravel 13 (FrankenPHP). Versioned REST API, validation, rate limiting, localization.
- **netkit** — Go 1.27, standard library plus OpenTelemetry. Concurrent DNS resolution, SSRF-guarded web inspection and
  RDAP lookups, and the allow-listed fetch the content connectors use, all with strict timeouts
  ([ADR 0017](docs/adr/0017-ssrf-guarded-outbound-inspection.md), [ADR 0032](docs/adr/0032-netkit-allow-listed-fetch.md)).
- **redis** — cache, queue and rate-limit counters (no persistence).
- **postgres** — curated Resources/Discover catalog, synced from `api/database/data/resources.json`, and the discovered
  content with its sources and run history. There is no authentication and no user data is stored.

Details: [architecture overview](docs/architecture/overview.md) · [repository structure](docs/architecture/structure.md) ·
[decisions (ADRs)](docs/adr/README.md) · [REST API (OpenAPI)](docs/api/openapi.yaml).

## Development

| Task | Command |
|---|---|
| Start / stop | `make up` / `make down` |
| All tests (Pest, Vitest, go test) | `make test` |
| Static analysis and formatting | `make lint` |
| End-to-end (Playwright) | `make e2e` |
| Tracing (Jaeger) and metrics per MCP tool (Prometheus, Grafana dashboard) with OpenTelemetry | `make observability` |
| Everything CI runs | `make check` |

Guides: [getting started](docs/guides/getting-started.md) · [configuration](docs/guides/configuration.md) ·
[adding a tool](docs/guides/adding-a-tool.md) · [agents (WebMCP, MCP)](docs/guides/agents.md) · [testing](docs/guides/testing.md) ·
[conventions](docs/guides/conventions.md).

## Contributing

Contributions are welcome — new tools especially. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md). Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## Credits

HelpMeDev is open source ([MIT](LICENSE)), at [github.com/felipedmoura/helpmedev](https://github.com/felipedmoura/helpmedev).
Started by [Felipe Moura](https://www.linkedin.com/in/felipedmoura/) and shaped by everyone who contributes.
Contributors are listed on the Community page of the app; you can add yourself as described in
[CONTRIBUTING.md](CONTRIBUTING.md#credits).

## License

[MIT](LICENSE)
