# 0031. Automated content ingestion: discover, don't curate

- Status: Accepted
- Date: 2026-12-01

## Context

HelpMeDev is more than its tools: people also want to know what is new (releases, security advisories, articles,
open-source projects, research) without a maintainer feeding the site by hand. The curated catalog (ADR 0010) is
content in Git and stays that way, but it cannot keep up with the ecosystem. The project is open source, so the answer
must run unattended, work with no API keys, and stay honest: nothing invented, everything attributed.

## Decision

**Sources are configuration in Git, like the catalog.** `api/database/data/content-sources.json` lists each source with
its connector, config, reliability (0-100), interval, default topics and whether it auto-publishes.
`content:sources-sync` (run on every deploy by `migrate`) validates each entry against the connector's own rules,
refuses unknown keys, and upserts policy without touching a source's runtime state (cursor, health, failures,
schedule). A source removed from the file is disabled, not deleted, so its history stays.

**One contract, one engine.** A connector (`App\Services\Content\Connectors\Connector`) knows only how to ask a source
and read its answer, and returns `DiscoveredItem`s. The engine owns everything else, so a new connector never touches
it ([guide](../guides/adding-a-content-connector.md)). Requests go through `SourceHttp`: a shared per-host budget,
retries with exponential backoff and jitter for transient failures, conditional requests (ETag, Last-Modified), and a
single mapping from failures to stable codes. Egress is netkit's allow-listed fetch ([ADR 0032](0032-netkit-allow-listed-fetch.md)).

**The pipeline**, each stage a small class with a pure, tested core:

1. **Validate**: a title and a public http(s) address, or the item is rejected.
2. **Normalize**: HTML is reduced to text with a spec-compliant parser (scripts, styles, iframes dropped, entities
   decoded, control and bidi characters removed), summaries cut at a word boundary with a visible ellipsis, boilerplate
   such as "No content." and WordPress link-backs dropped. Nothing is ever stored or rendered as HTML. A date in the
   future is discarded, and a missing date stays missing.
3. **Deduplicate**: the source's own id, then the canonical URL (tracking parameters, fragments, `www.`, scheme and
   trailing slash ignored), then the same title within 7 days, then a reworded headline (token similarity >= 0.85).
   A duplicate is a new *mention* of the existing item with that source's engagement figures, never a second item.
4. **Classify**: deterministic and explainable. Evidence per topic is added up from source tags (2.0), technologies
   found in the text (1.0 x location), topic keywords (0.6 x location) and the source's default topics (1.5), where the
   title weighs 3 and the summary 1. A topic needs 1.5 to count. The evidence is stored with the item. The vocabulary is
   `database/data/taxonomy.json` (17 topics, 100 technologies with parent relations such as Laravel -> PHP), validated
   on load.
5. **Enrich**: an `Enricher` hook with a `NullEnricher`. AI is optional and pluggable; this ADR does not add a
   provider, and the pipeline is complete without one.
6. **Score**: a weighted mean of reliability (.35), completeness (.15), engagement (.20), topic confidence (.15) and
   cross-source presence (.15). A source that reports no engagement has that component left out and the rest
   renormalized, so a blog is not punished for having no votes, and popularity can never carry an item alone.
   Recency is applied when reading, not stored.
7. **Decide**: *rejected* when nothing in it is about software or quality is far below the bar; *archived* when it is
   already older than the feed keeps (a back catalog on the first sync); *quarantined* when the source does not
   auto-publish or is below `CONTENT_REVIEW_BELOW_RELIABILITY`, when a time-sensitive item has no date, or when quality
   is borderline; *published* otherwise.

**Lifecycle**: discovered, processing, published, quarantined, archived, rejected, failed. Only published items are
public. Rejected items are stored (so they are not judged again) and forgotten after
`CONTENT_PURGE_REJECTED_AFTER_DAYS`; public items are archived after `CONTENT_ARCHIVE_AFTER_DAYS`.

**One failing source never affects another.** `IngestionService::run` never throws: any failure becomes a coded run
on that source. Health is *degraded* after one consecutive failure and *failing* after three; the wait before the next
attempt doubles with each failure up to a day and never undercuts a `Retry-After`. Jobs are unique per source and
run on their own `ingestion` queue, so health probes are never delayed behind slow sources.

**Attribution and honesty.** Every item keeps its canonical URL and its mentions (which sources showed it, with their
own figures). Summaries are the source's text, truncated, never generated. Nothing is fabricated: no date, summary,
author or metric that the source did not provide.

**Operation is a CLI, not a CMS.** There is no admin UI and no authentication to add one. `content:status` (also
`--json`) reports sources, health, the last 24 hours of runs (with p50/p95 duration) and items per state, all computed
from the tables the ingestion writes. `content:ingest`, `content:source`, `content:review` and `content:prune` cover
control and the exceptional case: reviewing what the rules held back or turned away. A Grafana dashboard
(`content-ingestion`, in the `observability` profile) shows runs, failures and latency per source from span metrics.
Spans and audit records carry the source, counts and codes, never URLs, titles, payloads or credentials.

**Untrusted by default.** Every field a connector returns is untrusted: text is sanitized, URLs are canonicalized and
refused unless public http(s), RSS/Atom documents that declare entities are refused before parsing, responses are
capped in size by netkit, and credentials (`GITHUB_TOKEN`, `STACK_EXCHANGE_KEY`, both optional) are read server-side,
sent only to their own host and never logged.

## Sources and their limits (verified 2026-12-01)

Official APIs and feeds only; no scraping. Details and terms are in [content-sources](../guides/content-sources.md).
Measured while building this: GitHub's unauthenticated search allows 10 requests per minute and the REST API 60 per
hour (read from its response headers), so GitHub sources run every 2 to 12 hours; the Stack Exchange API gives 300 requests per day without a key and
asks clients to honor a `backoff` field (honored); GitLab's anonymous limit is 500 requests per minute; the Algolia (Hacker News) limit could not be verified, so that source asks
once an hour; 15 of 35 sources answered `304 Not Modified` on the second run, so
conditional requests matter. Not included, and why: Reddit (403 to an automated client without app registration),
Papers with Code (redirects to Hugging Face), Hashnode (429 on its feed), blog.python.org (served as
`application/octet-stream`, which netkit refuses).

## Alternatives considered

- **A manual editorial workflow (admin UI, moderation).** Contradicts the goal, needs authentication this project
  deliberately does not have, and does not scale with contributors' time.
- **Scraping sites without an API or feed.** Fragile and often against the site's terms; refused as a principle.
- **An LLM to classify and summarize everything.** Costs money, needs keys, is not reproducible and can state
  things the source did not say. Deterministic rules come first; AI stays an optional enrichment behind an interface.
- **Storing visitor behavior on the server to personalize.** See [ADR 0033](0033-local-interest-model.md): it stays
  in the browser.

## Consequences

- A fresh install collects content with no configuration at all. Credentials only raise limits.
- The taxonomy is the main source of misclassification, and it is rule data in Git: a missed topic is fixed with a pull
  request. A first run on real data found false negatives (testing, agents) that were fixed this way, and
  `content:review --status=rejected` lists what the rules turned away.
- Quality scoring is a heuristic. The breakdown is stored with every item so it can be inspected and tuned.
- Sources can disappear or change format. That shows up as a failing source in `content:status`, not as an outage. The
  health endpoint has a non-critical `content` dependency: up while at most half of the enabled sources are failing
  (or ingestion is off, or there are none), degraded beyond that. It can make the API report `degraded`, never `down`.
