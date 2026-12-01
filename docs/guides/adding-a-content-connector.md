# Adding a content connector

A *connector* knows one kind of source: how to ask for it and how to read the answer. Everything else (scheduling,
retries, rate limits, deduplication, classification, scoring, publication) belongs to the engine, so adding a connector
never means changing it ([ADR 0031](../adr/0031-automated-content-ingestion.md)).

Adding a **source** that an existing connector can read (another blog's RSS feed, another GitHub topic) needs no code:
add an entry to [`api/database/data/content-sources.json`](../../api/database/data/content-sources.json). See
[content sources](content-sources.md). The rest of this page is for a new *kind* of source.

## Before you write code

1. **Use an official API or a feed.** Do not scrape pages, and never work around authentication, paywalls, `robots.txt`
   or rate limits.
2. **Read the terms and the rate limits.** Record them in [content-sources](content-sources.md) with the date you
   checked. If the API needs a credential, make it optional where the platform can degrade without it.
3. **Make a real request** and keep the response. Tests run against recorded real responses, not against what the
   documentation says.
4. Check what netkit allows ([ADR 0032](../adr/0032-netkit-allow-listed-fetch.md)): `https` on port 443, GET only,
   JSON or XML responses up to 5 MB, headers `Authorization`, `If-None-Match`, `If-Modified-Since` and `Accept`. A
   source that needs more needs a deliberate change there first.

## Steps

**1. Enum case.** Add it to `App\Enums\Content\ConnectorType`.

**2. The class**, in `api/app/Services/Content/Connectors/`, implementing `Connector`:

```php
final class ExampleConnector implements Connector
{
    public function type(): ConnectorType { return ConnectorType::Example; }

    public static function configRules(): array
    {
        return ['query' => ['required', 'string', 'max:100'], 'limit' => ['sometimes', 'integer', 'min:1', 'max:100']];
    }

    public function allowedHosts(ContentSource $source): array { return ['api.example.org']; }

    public function fetch(ContentSource $source, SourceHttp $http): FetchBatch
    {
        $result = $http->get('https://api.example.org/v1/things', ['q' => $source->config['query']], accept: 'application/json');

        $items = [];
        foreach (Json::objects(Json::payload($result->body), 'results') as $thing) {
            // Return what the source said. Missing fields are null, never guessed.
            $items[] = new DiscoveredItem(kind: ContentKind::Article, externalId: ..., title: ..., url: ..., ...);
        }

        return new FetchBatch($items, cursor: []);
    }
}
```

Rules for `fetch`:

- Get everything through `$http->get(...)`. It applies the per-host budget, retries and backoff, and turns failures into
  a `SourceFailedException` with a stable code. A connector never handles HTTP errors itself.
- Return `DiscoveredItem`s with the **source's own words**. Do not clean HTML, truncate, decode or lowercase: the
  pipeline does that for every connector.
- Use `Support\Json` for untyped payloads. A field with another type is `null`, not an error. A payload that is not
  usable at all is `Json::payload()` throwing `InvalidPayload`.
- Set `engagement` (0-1) from the source's own counters with `Support\Engagement`: you know what "very popular" means
  for that audience. Leave it `null` if the source reports nothing.
- Never invent a date, a summary or an author. `null` is a valid answer, and the pipeline holds undated time-sensitive
  items for review.
- Use the cursor (`$source->cursor`, returned in `FetchBatch`) for ETags and the like. Send them back as
  `etag:` / `lastModified:` and return `FetchBatch::notModified($cursor)` on a 304.
- Credentials: read them from `config('helpmedev.content.credentials.*')`, pass them only as the `authorization:`
  argument, and document the variable in [configuration](configuration.md) and `.env.example`.

**3. Register it** with one line in `ConnectorRegistry::CONNECTORS`.

**4. Test it.** Save a real response under `api/tests/Fixtures/Content/` (trim it, keep its structure), then add a case to
`connectorCases()` in `api/tests/Feature/Content/ConnectorsTest.php`. That one entry runs the **contract tests** every
connector must pass: valid items with unique ids and public URLs, config rules that accept your config and declare the
hosts used, requests that stay on those hosts, and nothing but `InvalidPayload` on empty or garbage answers. Add tests
for what is specific to the source (filters, how engagement is read, quirks of its payload) and a case with an invalid
config to the "rejects an invalid source config" dataset.

**5. Add a source** to `content-sources.json` (and run `php artisan content:sources-sync`). Pick `reliability` honestly
(official project feeds 90+, user-generated content 50-60), an `interval_minutes` that respects the rate limit, and
`default_topics` only when every item of the source really belongs to them.

**6. Try it for real**, with the stack running:

```bash
docker compose exec api php artisan content:sources-sync
docker compose exec api php artisan content:ingest my-source --now
docker compose exec api php artisan content:status
docker compose exec api php artisan content:review --status=rejected   # what the rules turned away: tune the taxonomy
```

## What the engine gives you for free

Scheduling per source, one job per source (unique), isolation from other sources, retries with exponential backoff,
`Retry-After` honored, health (healthy, degraded, failing) and growing waits between attempts, deduplication across
sources, classification with stored evidence, scoring, publication policy, retention, audit records, OpenTelemetry
spans and the operations report.
