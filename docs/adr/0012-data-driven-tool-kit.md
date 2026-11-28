# 0012. Data-driven tool kit for the bulk of the catalog

- Status: Accepted
- Date: 2026-11-28

## Context

[ADR 0004](0004-typed-explicit-tool-registry.md) defines one folder per tool: manifest, component, logic and four
`locales/*.json` files. That is right for tools with their own UI (JSON formatter, regex tester). The catalog now
also contains ~75 small tools that are variations of four shapes: *generate a list*, *validate a list*, *transform
text* and *compute from a few fields* (document generators and validators, text functions, math, geometry, dates).
Writing a folder with four JSON files for each would mostly copy boilerplate and make the four translations drift.

## Decision

- `features/Tools/Kit/` holds four generic components: `ListGenerator`, `RecordGenerator`, `Validator`,
  `TextTransform`, and `Calculator`, driven by declarative option definitions (`OptionDef`). They own layout,
  state, copy buttons, accessibility and error display.
- Pure logic stays framework-free and unit-tested, grouped by domain: `Documents/` (CPF, CNPJ, PIS, RENAVAM, CNH,
  voter ID, RG, CEP, civil certificates, state registration, cards, bank accounts), `Identity/` (names, people,
  companies, vehicles, resumes), `Strings/`, `Math/` (including `shapes.ts`), `Dates/`, `Misc/`.
- Each domain has `components.tsx` (thin wrappers that configure the kit) and `manifests.ts`. Manifests are built
  with `defineKitTool()`, which merges the shared kit strings (`Kit/messages.ts`) with the tool's own strings. All
  four locales are written next to the definition with `fourLocales(en, pt, es, fr)`.
- A domain's components load as one lazy chunk (a few kB each) instead of one chunk per tool. The 13 geometry tools
  share one `AreaCalculator` configured by `shapes.ts`.
- Everything still goes through the explicit registry, the same `ToolManifest` type and the registry tests
  (unique ids, translation parity). `AllTools.test.tsx` additionally mounts every client-side tool and fails on any
  missing translation key or error alert.
- All kit tools are `ToolProcessing.Client`.

## Consequences

- A new generator or validator is ~15 lines of configuration plus its pure function and tests.
- Tools with custom UI keep using the folder-per-tool layout of ADR 0004; the kit is not mandatory.
- Translations of kit tools live in TypeScript, not JSON. Parity is still enforced by the type checker (per
  `defineTool`) and by `registry.test.ts`.
- Domain chunks are slightly larger than per-tool chunks, but each stays far below the cost of the shared vendor chunks.
