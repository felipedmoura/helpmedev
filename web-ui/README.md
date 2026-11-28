# HelpMeDev Web UI

React 19 + TypeScript + Vite + Tailwind CSS 4 single-page app. In production it is served by nginx, which also
proxies `/api` to the API and sets security headers.

- Stack and conventions: [ADR 0008](../docs/adr/0008-frontend-stack.md), [conventions](../docs/guides/conventions.md)
- Adding a tool: [../docs/guides/adding-a-tool.md](../docs/guides/adding-a-tool.md)

## Run

From the repository root: `docker compose up -d --build`, then open http://localhost:5173.

```bash
docker compose exec web-ui npm test             # Vitest
docker compose exec web-ui npm run lint         # ESLint
docker compose exec web-ui npm run typecheck    # tsc -b
docker compose exec web-ui npm run build        # production bundle
make e2e                                        # Playwright against the running stack
```

## Layout

- `app/` — router table and thin route modules (`index.tsx`, `tools/[toolId].tsx`, …).
- `src/features/Tools/` — `registry.ts`, `types.ts` and one folder per tool.
- `src/api/` — `client.ts` → `routes/` → `fetchers/` → `hooks/` (TanStack Query).
- `src/components/ui` (`_ui`) — primitives; `src/components/layout` (`_layout`) — header, footer, states.
