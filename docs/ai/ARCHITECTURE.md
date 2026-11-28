# Architecture

Layer patterns. PHP/Laravel examples are conceptual: preserve the pattern, adapt to the technology. General rules in [AGENTS.md](../../AGENTS.md).

All code-level names (folders, files, classes, methods, variables, routes) are in English. UI text is multilingual (en, pt, es, fr); see section 15.

## 1. Models

Represent persisted entities and their relations.

- Fields and types declared/documented (nullability included).
- Relationships as semantically named, typed methods.
- Centralized casts; explicit mass-assignable attributes; no indiscriminate mass assignment.
- Entity-related constants; soft delete when needed.
- Sensitive attributes hidden from serialization.

Forbidden: complex business rules, use as DTOs between layers, unnecessary queries in methods, costly computed attributes.

```php
/**
 * @property string $id
 * @property string $name
 * @property string|null $description
 * @property int $quantity
 * @property Carbon|null $created_at
 */
class Product extends Model
{
    protected $fillable = ['name', 'description', 'quantity'];

    protected function casts(): array
    {
        return ['quantity' => 'integer'];
    }

    /** @return HasMany<ProductVariant, $this> */
    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class);
    }
}
```

## 2. Enums and constants

- One file per enum, organized by domain, importable anywhere.
- Stable internal values; no duplication; no string literals for known sets of values.
- Helper methods when they add meaning (`label()`, `isFinalized()`).
- `label()` returns a translation key/translated string, never hardcoded single-language text.

```php
enum OrderStatus: string
{
    case Pending = 'pending';
    case Processing = 'processing';
    case Completed = 'completed';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return __("orders.status.{$this->value}");
    }

    public function isFinalized(): bool
    {
        return in_array($this, [self::Completed, self::Cancelled], true);
    }
}
```

## 3. Controllers

Thin entry layer: receive, validate (Request), resolve entities, authorize, delegate to the Service, convert to Resource, return the proper HTTP response.

- Each public method documents route and verb (`@route POST /api/orders`).
- Forbidden: business rules, complex queries, direct persistence, arbitrary arrays in responses, multiple responsibilities, complex conditionals/extensive processing.

```php
/** @route POST /api/orders */
public function store(StoreOrderRequest $request): OrderResource
{
    return $this->service->create(
        data: CreateOrderData::fromRequest($request),
    );
}
```

## 4. Services

Execute use cases and implement business rules.

Structure (when applicable): typed reference to the Model, Repository (if used), other Services via dependency injection, query methods, create/insert, update, specific `set*`, delete, and private helpers.

### 4.1 Queries

Query Builder (or equivalent); organized, reusable filters (reuse the central mechanism if it exists); pagination; predictable ordering; eager loading (no N+1); only necessary columns; respect the user's access scope; indexes for frequent queries.

### 4.2 `set` methods

One per attribute (or set) with its own behavior: `setAttributeName`. They must:

1. Receive the entity and new value, explicitly typed.
2. Compare with the current value and skip the write when unchanged.
3. Preserve the previous value for auditing.
4. Update safely (transaction).
5. Dispatch the corresponding event.
6. Return the updated entity.

```php
public function setName(Product $product, string $name): Product
{
    if (($old = $product->name) === $name) {
        return $product;
    }

    DB::transaction(function () use ($product, $name, $old) {
        $product->name = $name;
        $product->saveOrFail();

        event(new ProductNameUpdated($product, $old, $name));
    });

    return $product;
}
```

### 4.3 `update`

Coordinates the `set*` methods inside a transaction, preserving the distinction between a missing field and a field explicitly sent as null.

```php
public function update(Product $product, UpdateData $data): ProductResource
{
    DB::transaction(function () use ($product, $data) {
        if (!($data->name instanceof _)) {
            $this->setName($product, $data->name);
        }
        // remaining attributes follow the same pattern
    });

    return new ProductResource($product);
}
```

### 4.4 Transactions

Required for: creating an entity with relationships, updating/deleting multiple records, processes spanning several Services, any operation that cannot leave a partial state. External effects (events, integrations) must run after commit (after-commit; outbox when needed).

### 4.5 Separation

A Service does not hold the whole system: an operation from another domain uses the responsible Service. Helpers not exposed externally are private.

## 5. Data Objects (DTOs)

Conversion from request/array to object happens at the application boundary.

| Object | Purpose |
|---|---|
| `CreateData` | Data to start a creation, typed, with conversion rules. |
| `InsertData` | Data ready for persistence, including derived/resolved values. |
| `UpdateData` | Updatable attributes, distinguishing not sent from null. |

Rules: typed properties; prefer immutability; `fromRequest`, `fromCreateData` etc. methods; centralized conversions; no HTTP validation mixed with persistence; no unnecessary properties.

### Partial updates

Three mandatory states, represented by a sentinel, discriminated optional type or equivalent:

1. Not sent: do not change.
2. Sent with value: update.
3. Sent as null: clear, if the rule allows.

## 6. Resources and HTTP responses

- All application data leaves through a Resource; never a Model or arbitrary array.
- Explicitly exposed fields; enums/types converted; optional relations via `whenLoaded` (no queries during serialization).
- Never expose passwords, tokens, credentials or internal attributes.
- Different representations of the same entity: specific Resources, not excessive conditionals.
- Predictable, consistent contracts across endpoints.
- Human-readable messages and enum labels are localized by request locale.

## 7. Events and Listeners

- Every audit-relevant `set*` dispatches an event: clear name (`ProductNameUpdated`), entity, previous and new value, dispatched after the consistent change, typed, organized by domain.
- Log Listeners: typed events, delegate to the central logging mechanism, no business rules, one method per event (groupable by domain), no duplicated records.
- Notifications and external integrations: decoupled; slow or third-party-dependent operations run asynchronously.

## 8. Permissions and roles

Centralized system. Permissions live in a single enum, pattern `domain.action`.

```php
enum Permission: string
{
    case Products_View = 'products.view';
    case Products_Create = 'products.create';
    case Products_Update = 'products.update';
    case Products_Delete = 'products.delete';
}
```

- No literal permission strings; always import the enum.
- A role has multiple permissions; a user has roles per system rules.
- Always checked on the backend; least privilege; never trust client-provided permissions.

## 9. Logging and auditing

- **A single centralized enum** of actions, by domain and operation (`auth.login`, `product.created`, `product.name_updated`, `user.role_updated`). No per-domain log enums.
- Record when applicable: user, action, entity, id, previous value, new value, timestamp, context.
- Never log passwords, tokens, secrets or credentials; protect personal data; avoid unnecessary content.
- Audit records must not be alterable or deletable by unauthorized users; structured, consistent format.
- Log actions and stored audit data are language-neutral (English keys); localization happens only at presentation.

## 10. Repositories

Use only if the architecture adopts the pattern and it adds value. They encapsulate create, update, delete, retrieval and reusable queries, with clear contracts. No business rules, no duplicated queries.

## 11. Validation and errors

- Input validation in Requests/Schemas: types, formats, required fields, limits, uniqueness, relationships, input-level business rules.
- Specific exceptions; do not catch to hide errors; no stack traces/internal messages to the client; standardized error responses distinguishing validation, authorization, not found and internal failure; log relevant technical errors.
- User-facing error and validation messages use translation keys and are localized.

## 12. Security

Validate/sanitize inputs; authentication and authorization on the backend; protect against SQL Injection and mass assignment; access control per resource and scope (user, organization); securely stored credentials; no internal details exposed; rate limiting when needed; transactions and attention to concurrency/race conditions. Hiding elements in the frontend is never a security control.

## 13. Performance

Evaluate: query count, N+1, indexes, pagination, eager loading, memory, batch operations, queues, cache with real benefit, concurrency, long transactions. No premature optimization, but do not ignore predictable bottlenecks.

## 14. File organization

Structure by domain and responsibility; related files close together with consistent naming; reuse existing directories; no generic files mixing responsibilities; technical docs updated with relevant changes and architectural decisions recorded. All folder and file names in English.

## 15. Internationalization (i18n)

- Supported UI locales: `en` (default/fallback), `pt`, `es`, `fr`.
- Translations live in locale files organized by domain (e.g. `lang/{locale}/products.*`), keyed by English, dot-notated keys.
- Resolve locale per request (authenticated user preference, then `Accept-Language`, then fallback `en`).
- Never concatenate translated fragments; use placeholders/pluralization from the i18n mechanism.
- Dates, numbers and currency are formatted per locale at presentation; store and transport in neutral formats (ISO 8601, UTC).
- Tests must cover that all four locales define every key (no missing translations).
