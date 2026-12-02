# 0008. Frontend stack and conventions

- Status: Accepted
- Date: 2026-11-28

## Context

The UI is a public, anonymous, mostly client-side tool catalog. It must be fast, accessible, translatable in
four languages and easy to extend by contributors who only know React.

## Decision

- **React + TypeScript (strict) + Vite**, single-page app served by nginx in production. No SSR: there is no
  per-user data and pages are cheap to render client-side.
- **Tailwind CSS v4** with design tokens declared as CSS variables (`src/theme/index.css`); light/dark follow the
  OS unless the user picks one. Fonts are self-hosted (Fontsource) — no third-party requests.
- **Visual language ("Workbench")**: quiet neutral surfaces (stone in light, graphite in dark) and a single
  signal colour (orange) for primary actions, focus and the brand mark. Structure comes from surface tone and
  spacing, not borders or shadows; only floating layers (command palette, drawer) get a shadow. Text colours
  are `ink` / `ink-muted` / `ink-subtle`, all AA on the surfaces they are used on (checked by axe).
- **Motion**: short, purposeful animations defined once in `src/theme/index.css` (`animate-pop-in`, `animate-page`,
  `animate-flash-*`, `skeleton`…): page and overlay entrances, tile hover, a sliding segmented-control thumb,
  a stroked checkbox tick, a custom select list (native popups cannot be themed), and a flash on outputs when their value changes. `prefers-reduced-motion` collapses
  all of them. Prefer CSS transitions over JavaScript animation.
- **Shell**: a left sidebar (icon rail when collapsed, drawer below `lg`) with a fixed structure plus the
  adaptive Pinned/Recent lists (ADR 0010), and a command palette (Ctrl/⌘+K, or `/` outside text fields).
- **Home is a funnel**: `/` asks what the visitor came to do (use a tool, learn, keep up, look something up, find a
  resource, work with AI) and routes to that area; the tools catalog lives at `/tools`, grouped by activity
  and then by category. Illustrations are hand-drawn inline SVG painted with the theme tokens
  (`src/features/Home/art.tsx`): no image requests, light/dark for free, compatible with the `img-src 'self'` CSP.
- **Own UI primitives** in `src/components/ui` (Button, Paper, Field, Badge, Alert, Kbd…), re-exported from `_ui`. Features
  compose primitives instead of styling raw elements ad hoc. No component library: the needed surface is small
  and a library would dominate the bundle and the look.
- **React Router** (data router) with thin route modules in `app/` and UI in `src/features/`.
- **API layer in three steps**: `api/routes` (path tuples, also used as query keys) → `api/fetchers`
  (pure functions over a small `fetch` client) → `api/hooks` (TanStack Query). Features never call `fetch`.
  `fetch` replaces axios: one less dependency, native `AbortSignal` timeouts.
- **State**: server state in TanStack Query, UI preferences and local usage data (ADR 0010) in small React
  contexts persisted to `localStorage`, form state in react-hook-form with zod schemas. No global state library is needed yet.
- **i18n**: i18next; shared strings in `src/i18n/locales/*.json`, tool strings next to each tool.
  `Accept-Language` is sent with every API call so server messages match the UI language.
- **Path aliases** (`_api`, `_ui`, `_features`, …) instead of deep relative imports (enforced by ESLint).
- **Quality gates**: ESLint (typescript-eslint strict type-checked), Prettier, `tsc -b`, Vitest + Testing
  Library, Playwright for end-to-end, axe-core for WCAG 2.2 AA on every page in both themes.
- **Bundle splitting**: every tool is a lazy chunk; stable vendors (react, router, query, i18n, icons) are
  split into named chunks (`build.rolldownOptions.output.codeSplitting`) so app releases do not invalidate
  them. Libraries used by a single lazy tool (forms, zod) stay in that tool's chunk.

## Consequences

- TypeScript stays on the 6.0 line until typescript-eslint supports 7.x.
- Contributors write plain React components; the registry handles routing and translation wiring.
