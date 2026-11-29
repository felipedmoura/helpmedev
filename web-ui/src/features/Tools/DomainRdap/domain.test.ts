import { daysUntil, expiryUrgency, normalizeDomainInput } from './domain';

describe('domain rdap helpers', () => {
  it('extracts the host from domains, URLs and e-mail addresses', () => {
    expect(normalizeDomainInput(' https://www.Example.COM/path?q=1 ')).toBe('example.com');
    expect(normalizeDomainInput('ana@Example.org')).toBe('example.org');
    expect(normalizeDomainInput('example.com.')).toBe('example.com');
    expect(normalizeDomainInput('example.com:8080')).toBe('example.com');
  });

  it('counts days to expiry and grades urgency', () => {
    const now = Date.parse('2026-11-29T00:00:00Z');

    expect(daysUntil('2026-12-09T00:00:00Z', now)).toBe(10);
    expect(daysUntil('2026-11-20T00:00:00Z', now)).toBe(-9);
    expect(daysUntil(null, now)).toBeNull();
    expect(daysUntil('nonsense', now)).toBeNull();
    expect(expiryUrgency(-1)).toBe('expired');
    expect(expiryUrgency(30)).toBe('soon');
    expect(expiryUrgency(31)).toBe('ok');
  });
});
