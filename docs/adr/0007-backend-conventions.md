# 0007. Backend layering and conventions

- Status: Accepted
- Date: 2026-11-28

## Context

`docs/ai/ARCHITECTURE.md` and `docs/ai/CODE_STANDARDS.md` define the layering every backend change follows.
This ADR records how those rules are applied in this codebase and the mechanisms chosen to implement them.

## Decision

Request flow:

```
Route (routes/api/v1.php) → Middleware → FormRequest (validation, FiltersUnvalidated)
  → final Controller (thin, @route docblock) → Data object (::fromRequest)
  → Service (use case, cache, events) → Integration client / Repository
  → Resource (explicit JSON contract)
Events → Listeners/Logs → AuditLogService (single LogAction enum)
```

Directory layout follows layers with domain sub-folders: `Data/<Domain>`, `Enums/<Domain>`, `Events/<Domain>`,
`Exceptions/<Domain>`, `Http/Requests/<Domain>`, `Http/Resources/<Domain>`, `Http/Integrations/<Service>`,
`Jobs/<Domain>`, `Listeners/Logs`, `Services`.

Mechanisms:

- **Dependency injection through constructor property promotion** (`private readonly`). It keeps dependencies
  explicit and testable through the container; no reflection-based property injection or service locator.
- **Data objects are `final readonly` PHP classes** with named constructors (`fromRequest`, `fromNetkit`).
  A data-object library (e.g. spatie/laravel-data) is deferred until partial updates (the "not sent vs null"
  sentinel from the architecture guide) are needed; adding it then is non-breaking.
- **Enums** live in `app/Enums`, values are stable lowercase strings, and user-facing text goes through
  translation keys (`ErrorCode::message()` → `__('errors.<code>')`). No hardcoded single-language labels.
- **Errors**: domain exceptions extend `ApiException` (error code + status). `ApiExceptionRenderer` renders every
  error as `{message, code, errors?, request_id}`; internal details never reach the client.
- **Versioned routes**: `routes/api/index.php` mounts `routes/api/v1.php` under `/api/v1`.
- **Quality gates**: Pint (Laravel preset), PHPStan/Larastan level 8, Pest.

## Consequences

- Fewer base classes: Laravel's own container, `Queueable` jobs and auto-discovered listeners are used directly.
- Adding a domain follows the checklist in `docs/guides/adding-a-tool.md` (server-side section).
