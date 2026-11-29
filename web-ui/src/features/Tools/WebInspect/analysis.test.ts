import type { WebHop } from '_models/Web';

import { certificateHealth, downgrades, missingSecurityHeaders } from './analysis';

const hop = (overrides: Partial<WebHop>): WebHop => ({
  url: 'https://example.com',
  status: 200,
  status_text: 'OK',
  protocol: 'HTTP/1.1',
  duration_ms: 1,
  headers: {},
  location: null,
  error: null,
  tls: null,
  ...overrides,
});

describe('web inspection analysis', () => {
  it('lists missing security headers only for successful responses', () => {
    expect(missingSecurityHeaders(hop({ headers: { 'x-frame-options': 'DENY' } }))).toEqual([
      'strict-transport-security',
      'content-security-policy',
      'x-content-type-options',
      'referrer-policy',
      'permissions-policy',
    ]);
    expect(missingSecurityHeaders(hop({ status: 301 }))).toEqual([]);
    expect(missingSecurityHeaders(hop({ status: null, error: 'timeout' }))).toEqual([]);
    expect(missingSecurityHeaders(hop({ url: 'http://example.com' }))).not.toContain('strict-transport-security');
  });

  it('grades certificates', () => {
    expect(certificateHealth(true, 90)).toBe('ok');
    expect(certificateHealth(true, 14)).toBe('soon');
    expect(certificateHealth(true, -1)).toBe('expired');
    expect(certificateHealth(false, 90)).toBe('untrusted');
  });

  it('detects HTTPS to HTTP downgrades', () => {
    expect(downgrades([hop({}), hop({ url: 'http://example.com' })])).toBe(true);
    expect(downgrades([hop({ url: 'http://example.com' }), hop({})])).toBe(false);
  });
});
