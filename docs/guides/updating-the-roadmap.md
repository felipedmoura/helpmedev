# Updating the roadmap

The public board (`/roadmap`) is curated in Git, like the Resources catalog. Visitors suggest ideas through GitHub Issues
and vote on cards; nothing they write is stored by us ([ADR 0020](../adr/0020-roadmap-board-and-anonymous-votes.md)).

## The file

`api/database/data/roadmap.json` is a list of items:

```json
{
  "slug": "jwt-verify",
  "status": "planned",
  "title": { "en": "Verify JWT signatures locally", "pt": "…", "es": "…", "fr": "…" },
  "summary": { "en": "One or two sentences.", "pt": "…", "es": "…", "fr": "…" },
  "tags": ["security"],
  "issue_url": "https://github.com/<owner>/<repo>/issues/42",
  "position": 1,
  "shipped_on": "2026-11-29"
}
```

| Field | Rules |
|---|---|
| `slug` | Stable id, lowercase words with hyphens. Changing it deletes the item (and its votes) and creates a new one. |
| `status` | `idea`, `planned`, `in_progress` or `done` (the four columns, left to right). |
| `title`, `summary` | English required (max 90 / 240 characters); other locales fall back to English. Write all four. |
| `tags` | Up to 6 lowercase keywords; they become the topic filter. |
| `issue_url` | Optional `https` link shown as "Discuss". |
| `position` | Order inside a column (lower first). Ideas and planned items with the same position are ordered by votes. |
| `shipped_on` | `YYYY-MM-DD`, required when `status` is `done`. Shipped items are listed newest first and no longer take votes. |

## Workflow

1. A visitor opens a pre-filled issue with the **Suggest an idea** button (needs `VITE_REPOSITORY_URL`). The issue is marked with the
   visitor's language so you can recognize it at a glance and answer in it: a flag in the title (🇺🇸 🇧🇷 🇪🇸 🇫🇷), a first line such as
   `**Idioma:** 🇧🇷 Português (`pt`)`, and the labels `idea` and `lang:en|pt|es|fr`. Create those labels once in the repository
   (GitHub ignores labels that do not exist when someone without write access opens the issue).
2. You triage it. If it is worth tracking, add an `idea` (or `planned`) item to `roadmap.json` with the issue link.
3. Move it along by changing `status` in a pull request; set `shipped_on` when it ships.
4. Deploys run `php artisan roadmap:sync` (the `migrate` service) and the board updates. Locally:
   `docker compose exec api php artisan roadmap:sync`.

The command validates the whole file first and changes nothing if anything is wrong, printing every problem.
Votes of items that still exist are kept; removing an item removes its votes.
