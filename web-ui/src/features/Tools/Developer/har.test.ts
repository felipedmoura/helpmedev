import { filterEntries, parseHar, sanitizeHar, typeOf } from './har';
import { HAR_SAMPLE } from './har.samples';

const result = parseHar(HAR_SAMPLE);
if (!result.ok) throw new Error(result.error);
const { entries, summary } = result;

describe('parseHar', () => {
  it('normalizes the entries', () => {
    expect(entries).toHaveLength(11);
    expect(entries[0]).toMatchObject({
      method: 'GET',
      host: 'shop.example.com',
      name: '/',
      status: 200,
      statusClass: 'ok',
      type: 'document',
      transferSize: 18_700,
      start: 0,
      time: 243,
      timings: { dns: 12, connect: 34, ssl: 22, wait: 182 },
      serverIp: '93.184.215.14',
    });
    expect(entries[9]).toMatchObject({ method: 'POST', statusClass: 'server', start: 1650 });
    expect(entries[10]).toMatchObject({ statusClass: 'failed', transferSize: 0 });
    expect(entries[7]).toMatchObject({ status: 304, fromCache: true });
  });

  it('summarizes the page load', () => {
    expect(summary).toMatchObject({
      requests: 11,
      errors: 3,
      onLoad: 980,
      onContentLoad: 640,
      finish: 1650 + 1 + 2310 + 2,
    });
    expect(summary.domains).toEqual([
      'analytics.example.org',
      'api.example.com',
      'cdn.example.com',
      'fonts.example.net',
      'shop.example.com',
    ]);
    expect(summary.byType.find((item) => item.type === 'fetch')).toMatchObject({ count: 3 });
  });

  it('rejects other JSON', () => {
    expect(parseHar('{')).toEqual({ ok: false, error: 'json' });
    expect(parseHar('{"log":{}}')).toEqual({ ok: false, error: 'notHar' });
  });
});

describe('filterEntries', () => {
  const none = { text: '', type: '', status: '', domain: '' } as const;

  it('filters by text, type, status class and domain', () => {
    expect(filterEntries(entries, { ...none, text: 'PRODUCTS' }).map((entry) => entry.index)).toEqual([5]);
    expect(filterEntries(entries, { ...none, type: 'image' })).toHaveLength(2);
    expect(filterEntries(entries, { ...none, status: 'errors' }).map((entry) => entry.status)).toEqual([401, 500, 0]);
    expect(filterEntries(entries, { ...none, status: 'redirect', domain: 'shop.example.com' })).toHaveLength(1);
  });
});

describe('typeOf', () => {
  it('guesses from the MIME type or extension when the browser did not say', () => {
    expect(typeOf('application/json', 'https://x/a')).toBe('fetch');
    expect(typeOf('', 'https://x/a.woff2?v=1')).toBe('font');
    expect(typeOf('', 'https://x/a', 'XHR')).toBe('fetch');
  });
});

describe('sanitizeHar', () => {
  it('removes cookies, auth headers and secret query values', () => {
    const clean = sanitizeHar(HAR_SAMPLE);

    expect(clean.text).not.toContain('s3cr3t');
    expect(clean.text).not.toContain('Bearer');
    expect(clean.text).not.toContain('abc123');
    expect(clean.text).toContain('token=%5Bredacted%5D');
    expect(clean.replaced).toBeGreaterThan(5);
    expect(parseHar(clean.text).ok).toBe(true);
  });
});
