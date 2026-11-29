import { describe, expect, it } from 'vitest';

import { buildServiceWorker } from './sw';

describe('buildServiceWorker', () => {
  it('versions the cache by content and never touches the API', () => {
    const a = buildServiceWorker(['/index.html', '/assets/a-1.js']);
    const same = buildServiceWorker(['/assets/a-1.js', '/index.html', '/index.html']);
    const other = buildServiceWorker(['/index.html', '/assets/a-2.js']);

    expect(a).toBe(same);
    expect(a).not.toBe(other);
    expect(a).toMatch(/const CACHE = 'helpmedev-[0-9a-f]{12}'/);
    expect(a).toContain("url.pathname.startsWith('/api/')");
    expect(a).toContain('"/assets/a-1.js"');
  });
});
