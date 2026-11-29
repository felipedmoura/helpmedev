import { createHash } from 'node:crypto';

/**
 * Service worker source. The cache name carries a hash of the precache list (asset names are content-hashed),
 * so every deploy installs a new cache and drops the old ones. The API is never intercepted or cached.
 */
export function buildServiceWorker(precache: readonly string[]): string {
  const files = [...new Set(precache)].sort();
  const version = createHash('sha256').update(files.join('\n')).digest('hex').slice(0, 12);

  return `// Generated at build time (web-ui/build/sw.ts). Do not edit.
const CACHE = 'helpmedev-${version}';
const PRECACHE = ${JSON.stringify(files)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('helpmedev-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  if (request.mode === 'navigate') {
    // Network first so prerendered pages and new deploys win online; the SPA shell answers offline.
    event.respondWith(fetch(request).catch(() => caches.match('/index.html')));
    return;
  }

  event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request)));
});
`;
}
