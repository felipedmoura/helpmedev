# Contributing to HelpMeDev

Thanks for helping! This guide covers the workflow; technical details live in [docs/](docs/README.md).

## Ways to contribute

- **Add a tool** — the most valuable contribution. Open a *Tool proposal* issue first to agree on scope, then
  follow [docs/guides/adding-a-tool.md](docs/guides/adding-a-tool.md). Most tools only touch `web-ui/`.
- **Add a content source or connector** — the platform discovers news, releases, advisories, repositories and papers
  on its own from public APIs and feeds. A feed or API an existing connector reads is one entry in
  `api/database/data/content-sources.json` ([guide](docs/guides/content-sources.md)); a new kind of source is one
  small class that never touches the ingestion engine ([guide](docs/guides/adding-a-content-connector.md)). Official
  APIs and feeds only: no scraping, and nothing that bypasses a limit or a login.
- **Improve the classification** — what a topic means is rule data in `api/database/data/taxonomy.json`. If good content
  is being turned away, `php artisan content:review --status=rejected` shows it; add the missing keyword in a pull request.
- **Suggest a resource** — add a link to Resources/Discover by editing `api/database/data/resources.json`
  ([guide](docs/guides/adding-a-resource.md)).
- **Fix a bug** — open (or pick) a *Bug report* issue and reference it in your PR.
- **Translations** — every UI string exists in `en`, `pt`, `es`, `fr`; improvements by native speakers are welcome.
- **Docs** — anything unclear is a bug.

## Workflow

1. Fork and create a branch from `development`: `feat/hash-generator`, `fix/json-error-position`.
2. Start the stack: `docker compose up -d --build` (only Docker is required).
3. Make focused changes with tests.
4. Run `make check` (lint + unit/integration tests + E2E). CI runs the same. If you touch the pure tool logic, `make core`
   also builds and tests the `@helpmedev/core` package and CLI.
5. Open a pull request against `development` and fill in the template.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/), in English:

```text
feat(tools): add hash generator
fix(api): return 503 when netkit times out
docs(adr): record decision on persistence
test(web-ui): cover base64 url-safe decoding
refactor(api): extract dns cache key builder
chore(deps): bump vite
```

Scopes: `api`, `web-ui`, `netkit`, `tools`, `infra`, `ci`, `docs`, `adr`, `deps`.
Do not add AI co-author trailers.

## Requirements for every PR

- Tests for new behavior; existing tests are never weakened to make code pass.
- UI strings translated in all four locales (parity tests enforce it).
- No secrets, personal data or real tokens in code, fixtures or screenshots.
- Client-side processing unless the server is truly needed ([ADR 0003](docs/adr/0003-client-side-processing-by-default.md)).
- No new dependency without a short justification in the PR description (maintenance, size, license).
- Structural changes come with an ADR ([docs/adr](docs/adr/README.md)).

## Credits

HelpMeDev was started by [Felipe Moura](https://www.linkedin.com/in/felipedmoura/) and is shaped by everyone
who contributes. After your first merged contribution you are welcome to add yourself to the `contributors`
list in [`web-ui/src/config/people.ts`](web-ui/src/config/people.ts) (your name, a public LinkedIn link and, if you like, your GitHub).
It is optional, and it shows on the Community page.

## Review

Maintainers review for correctness, security, privacy, accessibility and consistency with the
[conventions](docs/guides/conventions.md). Expect suggestions; small PRs get merged faster.

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE) and you follow
the [Code of Conduct](CODE_OF_CONDUCT.md).
