# Code conventions

The binding rules are in [AGENTS.md](../../AGENTS.md), [ai/ARCHITECTURE.md](../ai/ARCHITECTURE.md) and
[ai/CODE_STANDARDS.md](../ai/CODE_STANDARDS.md). This page summarizes how they apply here.

## General

- Code, comments, docs, commits: **English**. UI: **en, pt, es, fr** — no hardcoded user-facing strings.
- Small, typed units; no dead code; no abstractions without a second use.
- Comments explain *why* (constraints, contracts), not *what*.
- Never log secrets or tool input.

## Backend (`api/`)

- Layers and flow: [ADR 0007](../adr/0007-backend-conventions.md).
- Controllers are `final`, one public method per route with `@route VERB /path`, return a typed Resource.
- No business logic in controllers or FormRequests; no arrays between layers (Data objects instead).
- Enums for every known set of values (`ErrorCode`, `CacheKey`, `RateLimit`, `LogAction`, …).
- Errors: throw an `ApiException` subclass; never build error JSON by hand.
- Named arguments when calling services from controllers (`data:`).
- Format with Pint; PHPStan level 8 must pass without baseline.
- Deploys overlap two releases ([ADR 0023](../adr/0023-blue-green-deployments.md)): migrations are expand/contract
  (no rename or drop of anything the previous release uses), a changed cached payload gets a new `CacheKey`
  namespace, and queued jobs stay compatible for one release.

## Frontend (`web-ui/`)

- Route modules in `app/` stay thin; UI lives in `src/features`.
- Import through aliases (`_api`, `_ui`, `_layout`, `_features`, `_enums`, `_models`, `_types`, `_hooks`,
  `_utils`, `_state`, `_config`, `_i18n`); deep relative imports are rejected by ESLint.
- Features never call `fetch` directly: `api/routes` → `api/fetchers` → `api/hooks`.
- Use `_ui` primitives for controls, typography, surfaces and notices (`Alert`); Tailwind utilities for layout.
  Do not add borders, shadows or hard-coded colours: use the design tokens (`bg-paper-raised`,
  `bg-paper-sunken`, `text-ink-muted`, `bg-accent-soft`…) from `src/theme/index.css`.
- `Checkbox`, `Input` and `TextArea` keep native elements styled in `_ui`. `Select` is a custom listbox (ARIA
  select-only combobox) because the native popup cannot be styled: pass `options` and `onValueChange`, never
  `<option>` children. Show a
  computed value with `Output` or a read-only `TextArea` so it gets the result styling and change flash.
  Reuse the `animate-*` / `reveal` utilities for motion instead of ad-hoc keyframes.
- Anything that adapts to the user (pins, recents) reads from `_state/usage-context` and stays local (ADR 0010).
- Tool state that can be shared lives in option definitions (kit) so permalinks work; option keys never start with `_`
  (reserved for `_n` quantity and `_i` input, ADR 0013). Text a tool should accept from smart paste is read with
  `useInitialInput()` and listed in `Detect/input-tools.ts` (ADR 0016).
- Anything that stores data in the browser must be listed in `features/Privacy/privacy-data.ts`, so the privacy page
  shows it and can clear it. Tool input is stored only by the opt-in history (ADR 0019), never for credential tools.
- Components: `PascalCase.tsx`; hooks: `useX.ts`; non-component modules: `kebab-case.ts`.
- Pure logic lives in plain `.ts` modules with unit tests; components stay thin.
- Accessibility: every control has a label, errors use `role="alert"`, keyboard navigation works.

## Go (`services/`)

- Standard library first; `internal/` packages; `gofmt`, `go vet`, table-driven tests.
- Outbound connections to user-influenced hosts dial through `webinspect.DialPublic` (ADR 0017); never use the default
  `http.Client` for them.
- Errors wrap context (`fmt.Errorf("...: %w", err)`); no panics across package boundaries.

## Git

- Conventional Commits: `feat(tools): add hash generator`, `fix(api): …`, `docs(adr): …`.
- Small, focused commits; no generated artifacts, secrets or `.env` files.
- No AI co-author trailers.
