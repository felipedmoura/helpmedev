# Content sources

The sources HelpMeDev reads, and how to add one. The list lives in
[`api/database/data/content-sources.json`](../../api/database/data/content-sources.json); this page records what each
connector reads, its limits and the terms it was built against. Checked on **2026-12-01**: every endpoint was requested once with an honest `User-Agent`; limits shown in bold were read from the services' own response headers or documentation, and where a limit could not be confirmed it says so.

Principles ([ADR 0031](../adr/0031-automated-content-ingestion.md)): official APIs and feeds only, no scraping, no
bypassing authentication, paywalls, `robots.txt` or rate limits, credentials optional, attribution always. Every item
links to its original page and shows which sources mentioned it.

## Connectors

| Connector | Reads | Auth | Limits and terms |
|---|---|---|---|
| `rss` | RSS 2.0 and Atom: project release feeds (GitHub `releases.atom`, PyPI, php.net), engineering and project blogs, Medium publication feeds | none | Each publisher's feed is public for syndication; items keep a link to the original. Conditional requests (ETag / Last-Modified) are used where the server supports them (15 of 35 sources answered `304` in testing). |
| `hacker_news` | Front page via the [Algolia HN Search API](https://hn.algolia.com/api) | none | Public and keyless. Its documentation is a JavaScript page and its rate limit could not be re-verified, so the source makes one request per hour (24 a day). |
| `devto` | Top articles per tag from the [Forem API](https://developers.forem.com/api) | none | Public read endpoints that answer without a key. No rate limit was found in its documentation; the source makes 7 requests (one per tag) every 6 hours, within the shared per-host budget. Articles link to their canonical URL (the original author's site when cross-posted). |
| `github_repositories` | New, fast-rising repositories from [repository search](https://docs.github.com/en/rest/search/search#search-repositories) | optional `GITHUB_TOKEN` | Unauthenticated: **10 search requests per minute**. One request per source, every 12 hours. |
| `github_advisories` | Reviewed advisories from the [GitHub Advisory Database](https://docs.github.com/en/rest/security-advisories/global-advisories) (npm, Composer, PyPI, Go, RubyGems, Maven, NuGet, Rust...) | optional `GITHUB_TOKEN` | Unauthenticated: **60 requests per hour**. Uses the ETag, so an unchanged list costs no quota. The database is published under [CC BY 4.0](https://github.com/github/advisory-database#license). |
| `stack_exchange` | Highly voted recent questions from the [Stack Exchange API 2.3](https://api.stackexchange.com/docs) | optional `STACK_EXCHANGE_KEY` | Unauthenticated: **300 requests per day** (read from the API's `quota_max`); with a key the default quota is **10,000 per day** ([throttling docs](https://api.stackexchange.com/docs/throttle)). The `backoff` field the API returns is honored. Content is CC BY-SA: items always link to the question. |
| `npm_packages` | Packages from the [npm registry search API](https://github.com/npm/registry/blob/main/docs/REGISTRY-API.md) for a keyword such as `keywords:mcp`, with the date of the latest release and weekly downloads | none | Public and keyless. No limit is published that we could confirm; one request per source every 12 hours. |
| `gitlab_projects` | Newly created public projects of a topic from the [GitLab REST API](https://docs.gitlab.com/api/projects/) | none | Unauthenticated: **500 requests per minute** per IP (read from the `RateLimit-Limit` header). One request per source every 12 hours. New projects rarely have stars, so the default threshold is 1. |
| `hugging_face` | Trending models, and the curated daily papers (abstracts by their authors), from the [Hub API](https://huggingface.co/docs/hub/api) | none | Public endpoints that answer without a key; one request per source every 6 hours. Papers link to their page on Hugging Face. |

Optional credentials only raise rate limits. They are read on the server, sent only to their own host and never logged
or exposed to the browser. With none set, everything above works.

## Not included, and why

| Source | Why |
|---|---|
| Reddit | The API requires registering an application and restricts automated use; an unauthenticated request was refused (`403`). |
| Papers with Code | The API now redirects to Hugging Face; its trending papers are covered by the `hugging_face` papers feed. |
| Hashnode | Its feed answered `429` to an automated client. May be worth retrying; the RSS connector reads it if it works. |
| blog.python.org | Served as `application/octet-stream`; netkit only returns JSON and XML types. |
| arXiv | Readable with the `rss` connector (`kind: paper`, `strip_summary_prefix` for its "Announce Type" prefix), but the daily feeds are large (1.4 MB for cs.AI) and unselective; the Hugging Face daily papers are curated instead. |
| NVD, OSV, crates.io, Docker Hub, MCP registries | Not yet. crates.io, Docker Hub, Packagist and GitLab Explore all answered when probed, so they are candidates; the GitHub Advisory Database already aggregates OSV-compatible vulnerability data. Packagist and PyPI releases are read through their RSS feeds. |

## Adding a source

For a feed or API an existing connector reads, add an entry and open a pull request:

```json
{
  "slug": "symfony-releases",
  "connector": "rss",
  "name": "Symfony releases",
  "homepage_url": "https://github.com/symfony/symfony/releases",
  "config": {
    "feed_url": "https://github.com/symfony/symfony/releases.atom",
    "kind": "release",
    "title_prefix": "Symfony",
    "tags": ["symfony"],
    "max_items": 10
  },
  "reliability": 90,
  "interval_minutes": 360,
  "default_topics": ["frameworks"]
}
```

| Field | Rules |
|---|---|
| `slug` | Unique, kebab-case. It is the sync key: never change it. |
| `connector` | One of the [connectors](#connectors). |
| `config` | Validated by that connector; unknown keys are refused. See its class for the keys (`RssConnector`: `feed_url`, `kind`, `title_prefix`, `strip_summary_prefix`, `tags`, `max_items`). |
| `reliability` | 0-100. Official project feeds 90+, reputable engineering blogs 80-85, community content 55-65. Below `CONTENT_REVIEW_BELOW_RELIABILITY` (40) items always wait for review. |
| `interval_minutes` | At least 5. Respect the source's limits: GitHub search 720, release feeds 360-720. |
| `auto_publish` | Default `true`. `false` sends every item to review. |
| `default_topics` | Only when every item of the source belongs to them (an AI lab's blog: `artificial_intelligence`). |
| `enabled` | Default `true`. |

Use the **final** feed URL: netkit refuses redirects to another host, so a feed that redirects from `a.example` to
`b.example` must be listed as `b.example`.

```bash
docker compose exec api php artisan content:sources-sync        # validates every entry, reports every problem
docker compose exec api php artisan content:ingest symfony-releases --now
docker compose exec api php artisan content:status
```

## Operating it

| Command | Does |
|---|---|
| `content:status [--json]` | Sources and their health, the last 24 hours of runs (counts, p50/p95 duration), items per state, queue. |
| `content:ingest [source] [--now]` | Queue a source (or all), or run it here and print the result. |
| `content:source <slug> --enable\|--disable` | Stop or start a source until the next `content:sources-sync` (every deploy). For good, edit `enabled` in the file. |
| `content:review [id] [--status=quarantined\|rejected] [--publish\|--reject]` | The exceptional path: list what the rules held back or turned away, and decide. |
| `content:prune` | Retention: archive old items, forget rejected ones and old runs (also runs daily). |

A source that fails is not an incident: it is marked *degraded*, then *failing*, and retried with growing waits.
Everything else keeps running.
