# 0014. Build-time SEO pass instead of server-side rendering

- Status: Accepted
- Date: 2026-11-28

## Context

The web UI is a client-rendered SPA. Crawlers and link previews see the same empty shell for every URL, so tools
are hard to find through search engines, which is the main way people discover a utility site.

## Decision

- After `vite build`, the `helpmedev:prerender` plugin (`web-ui/build/prerender.ts`) loads the tool registry
  through Vite's SSR loader and writes one specialized copy of `index.html` per route: home, each category and
  each tool (`/tools/<id>/index.html`). Each has its own `<title>`, description, Open Graph tags, schema.org
  JSON-LD (`SoftwareApplication` for tools, `WebSite` + `SearchAction` for home) and a `<noscript>` fallback.
- Content is the English source text. The page is still a normal SPA: React renders on top of the same shell
  and the user's locale applies after load. There is no hydration and no Node server in production.
- With `VITE_SITE_URL` set at build time the pages also get canonical/`og:url` links, and `sitemap.xml` is
  generated. `robots.txt` is always generated. Without a site URL no absolute URL is invented.
- nginx serves the files with `try_files $uri $uri/index.html /index.html`; unknown paths still reach the SPA.
- The pure part (`build/seo.ts`) escapes every interpolated value and neutralizes `</script>` in JSON-LD; it is
  unit-tested.

## Consequences

- No runtime cost and no new server component; the CSP is unchanged (JSON-LD is data, not script).
- Localized landing pages (`/pt/...`, `hreflang`) are not provided: locale is a client preference. If organic
  traffic in other languages matters, a locale-prefixed route scheme would need a new ADR.
- Titles/descriptions in the head are English even for users in other locales until the SPA loads.
