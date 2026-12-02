import type { TlsCertificate, TlsCheckResult } from '_models/Tls';

import { chainPem, findTlsIssues, parseTlsTarget, protocolRisk } from './tls';

const certificate = (daysLeft: number): TlsCertificate => ({
  subject: 'CN=example.com',
  issuer: 'CN=CA',
  not_before: '2026-01-01T00:00:00Z',
  not_after: '2027-01-01T00:00:00Z',
  days_left: daysLeft,
  dns_names: ['example.com'],
  ip_addresses: [],
  key_type: 'RSA 2048',
  signature_algorithm: 'SHA256-RSA',
  serial: 'A1',
  sha256: 'a'.repeat(64),
  is_ca: false,
  pem: '-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----\n',
});

const result = (overrides: Partial<TlsCheckResult> = {}): TlsCheckResult => ({
  host: 'example.com',
  port: 443,
  duration_ms: 100,
  error: null,
  session: { version: 'TLS 1.3', cipher_suite: 'TLS_AES_128_GCM_SHA256', alpn: 'h2', ocsp_stapled: false },
  trust: { trusted: true, hostname_matches: true, verify_error: null },
  chain: [certificate(60)],
  protocols: [
    { name: 'TLS 1.0', supported: false },
    { name: 'TLS 1.1', supported: false },
    { name: 'TLS 1.2', supported: true },
    { name: 'TLS 1.3', supported: true },
  ],
  ...overrides,
});

describe('parseTlsTarget', () => {
  it('accepts hosts, URLs and host:port', () => {
    expect(parseTlsTarget('Example.com')).toEqual({ hostname: 'example.com', port: undefined });
    expect(parseTlsTarget(' https://WWW.Example.com:8443/path?q=1#x ')).toEqual({
      hostname: 'www.example.com',
      port: 8443,
    });
    expect(parseTlsTarget('mail.example.com:993')).toEqual({ hostname: 'mail.example.com', port: 993 });
    expect(parseTlsTarget('example.com.')).toEqual({ hostname: 'example.com', port: undefined });
  });

  it('keeps www: its certificate may differ from the apex', () => {
    expect(parseTlsTarget('www.example.com')?.hostname).toBe('www.example.com');
  });

  it('rejects credentials, IPv6 literals and empty input', () => {
    for (const value of [
      '',
      '   ',
      'user@example.com',
      'https://user:pw@example.com',
      '[::1]:443',
      'exa mple.com',
      ':443',
    ]) {
      expect(parseTlsTarget(value), value).toBeNull();
    }
  });
});

describe('findTlsIssues', () => {
  it('is quiet for a healthy host', () => {
    expect(findTlsIssues(result())).toEqual([]);
  });

  it('flags legacy protocols and missing TLS 1.3', () => {
    const issues = findTlsIssues(
      result({
        protocols: [
          { name: 'TLS 1.0', supported: true },
          { name: 'TLS 1.1', supported: true },
          { name: 'TLS 1.2', supported: true },
          { name: 'TLS 1.3', supported: false },
        ],
      }),
    );

    expect(issues.map((issue) => issue.id)).toEqual(['noTls13', 'legacyProtocols']);
    expect(issues[1]?.values).toEqual({ protocols: 'TLS 1.0, TLS 1.1' });
  });

  it('flags a host that offers nothing modern', () => {
    const protocols = [
      { name: 'TLS 1.0', supported: true },
      { name: 'TLS 1.2', supported: false },
      { name: 'TLS 1.3', supported: false },
    ];

    expect(findTlsIssues(result({ protocols })).map((issue) => issue.id)).toEqual([
      'noModernProtocol',
      'legacyProtocols',
    ]);
  });

  it('reports expiry, distrust and hostname mismatch, worst first', () => {
    expect(findTlsIssues(result({ chain: [certificate(-3)] }))[0]).toEqual({
      id: 'expired',
      tone: 'danger',
      values: { count: 3 },
    });
    expect(findTlsIssues(result({ chain: [certificate(9)] }))[0]).toEqual({
      id: 'expiresSoon',
      tone: 'warn',
      values: { count: 9 },
    });
    expect(
      findTlsIssues(
        result({ trust: { trusted: false, hostname_matches: true, verify_error: 'unknown_authority' } }),
      )[0],
    ).toEqual({
      id: 'notTrusted',
      tone: 'danger',
      values: { reason: 'unknown_authority' },
    });
    expect(
      findTlsIssues(
        result({ trust: { trusted: false, hostname_matches: false, verify_error: 'hostname_mismatch' } }),
      )[0]?.id,
    ).toBe('hostnameMismatch');
  });
});

describe('helpers', () => {
  it('classifies protocols', () => {
    expect(protocolRisk('TLS 1.0')).toBe('legacy');
    expect(protocolRisk('TLS 1.3')).toBe('modern');
  });

  it('joins the chain as one PEM bundle', () => {
    expect(chainPem([certificate(1), certificate(2)])).toBe(
      '-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----\n-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----\n',
    );
  });
});
