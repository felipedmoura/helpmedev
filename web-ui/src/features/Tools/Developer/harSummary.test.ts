import { harSummaryText } from './harSummary';
import type { HarEntry } from './har';

const entry = (over: Partial<HarEntry>): HarEntry =>
  ({
    index: 0,
    method: 'GET',
    url: 'https://example.com/a?token=secret',
    host: 'example.com',
    name: '/a?token=secret',
    status: 200,
    statusText: 'OK',
    statusClass: 'ok',
    mimeType: 'text/html',
    type: 'document',
    transferSize: 100,
    contentSize: 100,
    start: 0,
    time: 10,
    timings: {},
    fromCache: false,
    ...over,
  }) as unknown as HarEntry;

describe('harSummaryText', () => {
  it('is empty without entries', () => {
    expect(harSummaryText([])).toBe('');
  });

  it('lists the slowest first, counts failures and never includes query strings', () => {
    const text = harSummaryText([
      entry({ time: 10 }),
      entry({ name: '/slow?x=1', time: 900, status: 500, host: 'api.example.com', transferSize: 2048 }),
    ]);
    const lines = text.split('\n');

    expect(lines[0]).toContain('2 requests, 1 failed, 2148 bytes');
    expect(lines[1]).toBe('500 GET api.example.com/slow 900ms 2048B');
    expect(text).not.toContain('secret');
    expect(text).not.toContain('x=1');
  });

  it('limits the number of lines', () => {
    const many = Array.from({ length: 200 }, (_, index) => entry({ time: index }));

    expect(harSummaryText(many).split('\n')).toHaveLength(61);
  });
});
