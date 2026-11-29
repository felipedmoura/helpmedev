# Adding a resource to Resources / Discover

The catalog is versioned content: edit [`api/database/data/resources.json`](../../api/database/data/resources.json)
and open a pull request ([ADR 0010](../adr/0010-postgresql-for-the-curated-catalog.md)).

```json
{
  "slug": "open-meteo",
  "kind": "api",
  "name": "Open-Meteo",
  "url": "https://open-meteo.com/",
  "description": {
    "en": "Open-source weather API with forecasts and historical data, no API key required.",
    "pt": "API de clima open source com previsões e dados históricos, sem chave de API."
  },
  "tags": ["rest", "weather", "open-data"],
  "repository_url": "https://github.com/open-meteo/open-meteo",
  "license": "AGPL-3.0"
}
```

| Field | Rules |
|---|---|
| `slug` | Required, unique, kebab-case, ≤ 100 chars. Never change it once published (it is the sync key). |
| `kind` | `documentation`, `reference`, `learning`, `tool` (Resources) or `library`, `framework`, `api`, `project` (Discover). |
| `name` | Required, ≤ 120 chars. |
| `url` | Required, `https://`. |
| `description` | Object keyed by `en`, `pt`, `es`, `fr`; `en` required, ≤ 300 chars each. Missing locales fall back to English. |
| `tags` | Up to 12 lowercase keywords (`a-z0-9.+#-`), unique within the entry. |
| `repository_url` | Optional, `https://`. |
| `license` | Optional SPDX identifier (`MIT`, `Apache-2.0`, …). |
| `featured` | Optional boolean; featured entries are listed first. Maintainers decide. |

What belongs here: free or open-source, actively maintained, broadly useful to developers. No affiliate links,
no paid-only products, no URLs with tracking parameters.

Check your change locally:

```bash
docker compose exec api php artisan resources:sync   # validates every entry and syncs the database
```

Removing an entry from the file removes it from the database on the next sync.

## Keeping links healthy

`make check-links` (also run weekly by `.github/workflows/links.yml`) requests every `url` and `repository_url` in
`resources.json` and fails on dead links. Pull requests only validate that URLs are well-formed `https` links.

Visitors can star resources; favorites live only in their browser (`helpmedev.favorites.v1`, see
[ADR 0010](../adr/0010-local-usage-personalization.md)), never on the server.
