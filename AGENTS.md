# AGENTS.md

General rules for any AI agent working on this project. Details in:

- [docs/ai/ARCHITECTURE.md](docs/ai/ARCHITECTURE.md): layers, patterns and examples.
- [docs/ai/CODE_STANDARDS.md](docs/ai/CODE_STANDARDS.md): code, typing, language, testing and Git.

The patterns are language/framework independent; examples (PHP/Laravel) are conceptual. Development starts with the backend.

## Language rules

- **Code level is English only**: folders, files, classes, functions, variables, database objects, routes, enums, permissions, log actions, events, comments, documentation, tests and commit messages.
- **UI is multilingual**: English (`en`), Portuguese (`pt`), Spanish (`es`) and French (`fr`). English is the source/fallback locale.
- No user-facing text hardcoded in code. Use translation keys (in English, e.g. `products.created`) resolved through locale files. Enum `label()` methods return translation keys or translated strings, never hardcoded single-language text.
- Every new UI string must ship with all four translations.
- API responses and validation messages shown to users must be translatable; localize by request locale.

## Rule hierarchy

1. Functional requirements and business rules.
2. Security, data integrity and consistency.
3. Architecture (`docs/ai/ARCHITECTURE.md`).
4. Existing project conventions.
5. Language and framework best practices.

On conflict, never change the architecture silently: analyze the impact and explain the decision.

## Mandatory workflow

1. **Analysis**: understand the requirement; examine related code, stack/versions, patterns, entities, events, permissions and impacts. No isolated solutions.
2. **Planning**: components to create/change, responsibilities per layer, events, logs, permissions and tests. Raise doubts/risks before irreversible decisions.
3. **Implementation**: follow patterns, reuse components, explicit typing, security/authorization/auditing, no out-of-scope changes.
4. **Verification**: review, run tests, static analysis and formatting; fix regressions.
5. **Finalization**: update docs, review files, commit, report what was done, tests and results, limitations and pending items.

## Non-negotiable rules

1. No business rules in Controllers.
2. No generic arrays between layers: use Data Objects.
3. HTTP responses go through Resources; never return Models.
4. Centralized enums and permissions; no scattered string literals.
5. Specific `set*` methods for changes with their own behavior.
6. Events for relevant changes, bound to audit Listeners.
7. Log actions in a single centralized enum.
8. Transactions wherever atomicity is needed.
9. Authorization always on the backend.
10. Tests proportional to the feature.
11. Preserve existing patterns; no complexity without justification.
12. Do not add the AI as co-author or add co-authorship trailers to commits.
13. Do not use names/identifiers from external projects used only as style reference.
14. Code and file names in English; UI in en/pt/es/fr.
15. A task is not done until verified.

## Autonomy and exceptions

Patterns are not mechanical. An exception requires: technical justification, preserved security/integrity, architectural consistency, documentation if relevant, and communication to the user. Priority: organized, secure, testable, sustainable software, not more classes or abstractions.
