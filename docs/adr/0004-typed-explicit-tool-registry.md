# 0004. Typed, explicit tool registry instead of plugins

- Status: Accepted
- Date: 2026-11-28

## Context

The catalog must grow through contributions without touching many files, while staying safe (no arbitrary
code loading) and statically checked.

## Decision

- Each tool is a folder `web-ui/src/features/Tools/<ToolName>/` containing a `manifest.ts`, its UI component,
  pure logic with tests, and `locales/{en,pt,es,fr}.json`.
- The manifest (`ToolManifest`) declares id, category, icon, tags, processing mode, a lazily imported
  component, translations and references. `defineTool()` type-checks the translations of every locale against
  the English bundle.
- `features/Tools/registry.ts` lists manifests **explicitly**. Routes (`/tools/:id`), navigation, category pages,
  search and translation registration all derive from it.
- Each tool is code-split (`React.lazy`) and rendered inside an error boundary.

## Alternatives considered

- **Dynamic plugins / remote modules**: runtime loading of third-party code is a supply-chain and XSS risk and
  defeats static typing.
- **File-system auto-discovery (`import.meta.glob`)**: saves one line per tool but hides what is registered and
  makes ordering implicit.
- **Catalog served by the API**: would duplicate metadata in two places for tools that do not touch the backend.

## Consequences

- Adding a tool = one folder + one line in the registry (see `docs/guides/adding-a-tool.md`).
- Registry tests enforce unique ids, valid categories and translation parity.
