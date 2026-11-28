import { formatRelative, parseTimestamp, timestampViews } from '_features/Tools/TimestampConverter/timestamp';

describe('parseTimestamp', () => {
  it('detects seconds and milliseconds', () => {
    expect(parseTimestamp('1700000000')).toEqual({ ok: true, date: new Date(1_700_000_000_000), source: 'seconds' });
    expect(parseTimestamp('1700000000123')).toEqual({
      ok: true,
      date: new Date(1_700_000_000_123),
      source: 'milliseconds',
    });
    expect(parseTimestamp('-86400')).toMatchObject({ ok: true, source: 'seconds' });
    expect(parseTimestamp('1.5')).toEqual({ ok: true, date: new Date(1500), source: 'seconds' });
  });

  it('parses date strings', () => {
    expect(parseTimestamp('2024-02-29T12:00:00Z')).toEqual({
      ok: true,
      date: new Date(Date.UTC(2024, 1, 29, 12)),
      source: 'date',
    });
  });

  it('rejects garbage and out-of-range values', () => {
    expect(parseTimestamp('')).toEqual({ ok: false });
    expect(parseTimestamp('tomorrow-ish')).toEqual({ ok: false });
    expect(parseTimestamp('99999999999999999999')).toEqual({ ok: false });
  });
});

describe('formatting', () => {
  const now = Date.UTC(2026, 0, 10, 12);

  it('formats relative time in the requested locale', () => {
    expect(formatRelative(new Date(now - 3 * 86_400_000), 'en', now)).toBe('3 days ago');
    expect(formatRelative(new Date(now + 2 * 3_600_000), 'pt', now)).toBe('em 2 horas');
    expect(formatRelative(new Date(now), 'en', now)).toBe('now');
  });

  it('builds every representation', () => {
    const views = timestampViews(new Date(Date.UTC(2024, 1, 29, 12, 30)), 'en-US', 'UTC', now);

    expect(views).toMatchObject({
      seconds: '1709209800',
      milliseconds: '1709209800000',
      iso: '2024-02-29T12:30:00.000Z',
      rfc7231: 'Thu, 29 Feb 2024 12:30:00 GMT',
    });
    expect(views.local).toContain('February 29, 2024');
  });
});
