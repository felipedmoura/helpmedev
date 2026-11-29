# 0018. A publishable core package and a CLI built from the app's own logic

- Status: Accepted
- Date: 2026-11-29

## Context

The tools' logic (CPF/CNPJ, Pix, boleto, cron, CIDR, JWT, hashes…) is pure, typed and tested, and it is the project's
most reusable asset. Developers also want it in scripts, CI and test fixtures without opening a browser. Copying it
into a second codebase would let the two drift, and moving it out of the app would break the architecture of
ADR 0004 and ADR 0012 (tools live under `web-ui/src/features/Tools`).

## Decision

- `packages/core` publishes **`@helpmedev/core`**: a curated barrel (`src/index.ts`) that re-exports the pure
  functions of the web UI **from their current location**. The app remains the single source of truth.
- The build (`scripts/build.mjs`) bundles the barrel with Rolldown, resolving the app's path aliases, into one ESM
  file. Declarations come from `tsc --emitDeclarationOnly` and a rewrite step turns alias imports into relative
  ones, so consumers never see `_features/...`. Only `yaml` and `sql-formatter` stay external runtime dependencies.
- Only framework-free modules are exported: no React, no DOM (so the XML formatter and QR generator are not part of
  it), no network. Everything runs on Node ≥ 20 with Web Crypto.
- `bin/helpmedev.mjs` is a small CLI over the package (`npx @helpmedev/core cpf generate`, `pix decode …`), with no
  extra dependencies. Output is plain text or JSON (`--json`), exit code 1 for invalid input.
- Tests: `node --test` runs against the built bundle (`npm test` in `packages/core`), including the CLI, so the
  published artifact is what is verified. CI builds and tests it.
- Versioning: the package has its own semver. Publishing is a manual, reviewed step (`npm publish --access public`
  from `packages/core`); the repository does not publish automatically.

## Consequences

- A function becomes public API by being added to `src/index.ts`; an accidental move or rename in the app is caught
  by the package's typecheck and tests.
- The package depends on app source paths, so it must be built from the monorepo, not from npm.
- Consumers get the same validation rules as the web tools, including their documented limits.
