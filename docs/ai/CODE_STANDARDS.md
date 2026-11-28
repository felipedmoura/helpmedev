# Code, language, testing and Git standards

Complements [AGENTS.md](../../AGENTS.md) and [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. Principles

SOLID, DRY, KISS, Separation of Concerns, Clean Code, Composition over Inheritance (when appropriate), Explicit over Implicit, Fail Fast.

## 2. Language

- **Code level is English only**: folders, files, classes, methods, variables, constants, database tables/columns, routes, enum cases and values, permissions, log actions, events, comments, documentation, tests and commit messages.
- **UI is multilingual**: `en`, `pt`, `es`, `fr` (`en` is the fallback). No hardcoded user-facing text; use translation keys.
- New UI strings are added to all four locale files in the same change.
- Use ASCII, English identifiers; no accented or non-English names in code.

## 3. Conventions

- Descriptive names; no unnecessary abbreviations.
- Small functions, single responsibility, few parameters.
- Explicit typing; avoid `any`, `mixed` and equivalents when a precise type exists.
- No dead code, unused imports or incomplete implementations.
- No duplicated logic; consistently organized imports.
- Do not duplicate existing functionality; do not create abstractions, services or layers without technical justification.

## 4. Comments

Explain purpose, important business rules, non-obvious behavior, technical constraints, reasons for decisions and relevant contracts. No redundant or line-by-line comments. Models and DTOs document fields and nullability.

## 5. Testing

Every new or changed feature has tests proportional to its complexity and criticality:

- Unit: business rules.
- Integration: component communication.
- Persistence and relationships.
- Authorization and permissions.
- Main HTTP flows.
- Events and listeners.
- Error scenarios.
- Partial updates and null values.
- Localization: all four locales define every translation key.

Completion criteria:

- Run the relevant tests, static analysis and formatting available.
- Fix introduced regressions.
- Never remove or weaken tests to make an implementation pass.
- Evaluate pre-existing failures before ignoring them.
- Written code is not a finished feature.

## 6. Git

- Small, coherent, descriptive commits, made after implementation and verification; separate unrelated changes.
- Commit messages in English, Conventional Commits:

```text
feat(products): add product creation flow
fix(auth): correct token validation
refactor(orders): extract status update logic
test(users): add permission coverage
docs(architecture): document service conventions
```

- Do not include temporary files, secrets, credentials or unnecessary artifacts.
- **Do not add the AI as co-author**: no `Co-Authored-By` or AI co-authorship trailers/metadata.
- Do not rewrite history without need.
- No push or destructive remote operations without authorization.
