import { compactNumber, relativeTime } from './relative-time';

const now = new Date('2026-12-01T12:00:00Z');

describe('relativeTime', () => {
  it.each([
    ['2026-12-01T11:59:30Z', 'now'],
    ['2026-12-01T11:55:00Z', '5 minutes ago'],
    ['2026-12-01T09:00:00Z', '3 hours ago'],
    ['2026-11-30T12:00:00Z', 'yesterday'],
    ['2026-11-26T12:00:00Z', '5 days ago'],
    ['2026-11-10T12:00:00Z', '3 weeks ago'],
    ['2026-09-01T12:00:00Z', '3 months ago'],
    ['2024-12-01T12:00:00Z', '2 years ago'],
  ])('%s reads %s', (iso, expected) => {
    expect(relativeTime(iso, now, 'en')).toBe(expected);
  });

  it('follows the language', () => {
    expect(relativeTime('2026-12-01T09:00:00Z', now, 'pt')).toBe('há 3 horas');
    expect(relativeTime('2026-11-30T12:00:00Z', now, 'es')).toBe('ayer');
  });

  it('never claims the future', () => {
    expect(relativeTime('2026-12-02T12:00:00Z', now, 'en')).toBe('now');
  });
});

describe('compactNumber', () => {
  it('shortens big counts', () => {
    expect(compactNumber(851, 'en')).toBe('851');
    expect(compactNumber(12_193, 'en')).toBe('12.2K');
  });
});
