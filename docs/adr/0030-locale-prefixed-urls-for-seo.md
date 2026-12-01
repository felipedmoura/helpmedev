# 0030. Portuguese gets its own URLs (`/pt/...`) for search engines

- Status: Accepted
- Date: 2026-12-01

## Context

[ADR 0014](0014-build-time-seo-prerender.md) prerenders English-only pages, and the language was a client
preference. Brazilians search in Portuguese ("validador de cpf", "gerar chave pix"), and a search engine never
runs the language detector, so none of the Brazilian tools could rank for those searches.

## Decision

- Portuguese is served under a `/pt` prefix (`/pt`, `/pt/tools/cpf-validator`, …). English stays at the root, so
  existing URLs and links do not change. Spanish and French stay a client-side preference (no prefix).
- The prerender pass writes both languages: title, description, `html lang`, JSON-LD `inLanguage` and the
  `<noscript>` fallback come from that language's messages. Each page carries a self canonical link and
  `hreflang` alternates (`en`, `pt`, `x-default` → English). `sitemap.xml` lists both with `xhtml:link` alternates.
- In the browser, a `/pt` URL decides the language, and the router runs with `basename="/pt"`, so every in-app link
  keeps the prefix without touching each `Link`. `changeLocale()` (language menu and command palette) reloads
  once when the switch crosses the prefix boundary; other switches stay in the page.
- Share links use the full path, so a link copied on `/pt/...` opens in Portuguese.
- There is no automatic redirect from `/` based on the browser language: it would hide the English pages from
  crawlers and surprise people who chose English.
- Tool descriptions get a short localized suffix (`seo.toolDescription`, all four locales).

## Consequences

- No new runtime component. nginx is unchanged (`try_files $uri $uri/index.html /index.html` already serves
  `/pt/.../index.html`); pages not prerendered fall back to the shell, and the URL still sets the language.
- The sitemap doubles (about 160 → 320 URLs).
- Adding another prefixed language means adding it to `prefixedLocales`, to the prerender loop and to the
  `hreflang` list; content for it must exist in every tool manifest (already required).
- A person who has used `/pt` keeps Portuguese when opening `/`, because the choice is stored in the browser.
