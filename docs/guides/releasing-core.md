# Releasing @helpmedev/core

The library and CLI in `packages/core` are published to npm as `@helpmedev/core`
([ADR 0018](../adr/0018-core-package-and-cli.md)). Publishing needs your npm account, so it is a manual step that
CI then carries out.

## One time

1. Make sure you own the `@helpmedev` scope on npm (create the organization, or publish under your own scope and
   change `name` in `packages/core/package.json`).
2. Create an npm **automation token** and save it as the repository secret `NPM_TOKEN`.

## Each release

1. Update `version` in `packages/core/package.json` (semantic versioning) and the changelog line in the commit.
2. Check what will be published (no files outside `dist`, `bin`, `README.md` and `LICENSE`):

   ```bash
   cd packages/core
   npm ci
   npm test
   npm pack --dry-run
   ```

3. Tag and push. The workflow `release-core.yml` verifies that the tag matches the version, runs the type check and the
   tests, and publishes with provenance (the package page then links back to this repository and commit):

   ```bash
   git tag core-v0.1.0
   git push origin core-v0.1.0
   ```

To publish by hand instead: `cd packages/core && npm publish` (`publishConfig` already sets public access).

After the first release, change the install instructions that say "until the package is published" in
[agents.md](agents.md) and the package README.
