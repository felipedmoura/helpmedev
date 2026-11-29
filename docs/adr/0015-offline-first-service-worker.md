# 0015. Offline support through a generated service worker

- Status: Accepted
- Date: 2026-11-28

## Context

Almost every tool runs in the browser (ADR 0003), so it can work without a network once the app is loaded. Until
now a reload offline showed a blank page.

## Decision

- The build generates `sw.js` (`web-ui/build/sw.ts`, `pwa.ts`): no Workbox, ~40 lines. It precaches the SPA shell,
  every content-hashed asset (all lazy tool chunks included) and the icon/manifest. The cache name is a hash of
  that list, so each deploy installs a fresh cache and deletes older `helpmedev-*` ones.
- Navigations are network-first (prerendered pages and new deploys win online) and fall back to the cached shell
  offline; assets are cache-first.
- The service worker never handles `/api/` or non-GET requests and stores no user data, only the app's static files.
- Registration happens in production builds only (`utils/service-worker.ts`), so dev servers are never cached, and
  a failed registration is ignored.
- `manifest.webmanifest` makes the app installable. Server-side tools show an "you are offline" notice instead of
  failing silently.
- nginx already serves everything except `/assets/` with `no-cache`, so browsers re-check `sw.js` on every visit.

## Consequences

- First visit downloads all chunks in the background (a few hundred kB gzipped) so offline works from the second load.
- The manifest has an SVG icon only; some platforms prefer PNG 192/512 icons for the install prompt.
- A new version activates immediately (`skipWaiting`) and applies on the next navigation or reload.
