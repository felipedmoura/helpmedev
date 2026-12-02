import type { TlsCertificate, TlsCheckResult } from '_models/Tls';

/** TLS-on-connect ports the server accepts (mirrors the API; STARTTLS ports are not offered). */
export const tlsPorts = [443, 465, 636, 853, 993, 995, 8443] as const;

export interface TlsTarget {
  hostname: string;
  port: number | undefined;
}

/** Accepts "example.com", "https://Example.com:8443/path" or "example.com:993"; returns null for anything else. */
export function parseTlsTarget(input: string): TlsTarget | null {
  let value = input
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '');

  value = value.replace(/[/?#].*$/, '').replace(/\.$/, '');

  if (value === '' || /[@\s[\]]/.test(value)) {
    return null;
  }

  const match = /^(.+):(\d{1,5})$/.exec(value);

  if (match) {
    const hostname = match[1] ?? '';
    const port = Number(match[2]);

    return hostname === '' || hostname.includes(':') ? null : { hostname, port };
  }

  return value.includes(':') ? null : { hostname: value, port: undefined };
}

export type ProtocolRisk = 'modern' | 'legacy';

/** TLS 1.0 and 1.1 were deprecated by RFC 8996; browsers dropped them in 2020. */
export function protocolRisk(name: string): ProtocolRisk {
  return name === 'TLS 1.0' || name === 'TLS 1.1' ? 'legacy' : 'modern';
}

export type TlsFindingId =
  'legacyProtocols' | 'noTls13' | 'noModernProtocol' | 'expiresSoon' | 'expired' | 'notTrusted' | 'hostnameMismatch';

export interface TlsFinding {
  id: TlsFindingId;
  tone: 'danger' | 'warn' | 'info';
  values?: Record<string, string | number>;
}

/** Objective observations about a successful check, most serious first. */
export function findTlsIssues(result: TlsCheckResult): TlsFinding[] {
  const findings: TlsFinding[] = [];
  const leaf = result.chain[0];
  const supported = new Set(result.protocols.filter((protocol) => protocol.supported).map((protocol) => protocol.name));
  const legacy = [...supported].filter((name) => protocolRisk(name) === 'legacy');

  if (result.trust && !result.trust.trusted) {
    findings.push(
      result.trust.verify_error === 'hostname_mismatch'
        ? { id: 'hostnameMismatch', tone: 'danger' }
        : { id: 'notTrusted', tone: 'danger', values: { reason: result.trust.verify_error ?? 'invalid' } },
    );
  }

  if (leaf && leaf.days_left < 0) {
    findings.push({ id: 'expired', tone: 'danger', values: { count: -leaf.days_left } });
  } else if (leaf && leaf.days_left <= 14) {
    findings.push({ id: 'expiresSoon', tone: 'warn', values: { count: leaf.days_left } });
  }

  if (result.protocols.length > 0) {
    if (!supported.has('TLS 1.2') && !supported.has('TLS 1.3')) {
      findings.push({ id: 'noModernProtocol', tone: 'danger' });
    } else if (!supported.has('TLS 1.3')) {
      findings.push({ id: 'noTls13', tone: 'info' });
    }
  }

  if (legacy.length > 0) {
    findings.push({ id: 'legacyProtocols', tone: 'warn', values: { protocols: legacy.join(', ') } });
  }

  return findings;
}

/** The chain as one PEM bundle, in the order the server sent it (leaf first). */
export function chainPem(chain: readonly TlsCertificate[]): string {
  return chain.map((certificate) => certificate.pem.trim()).join('\n') + '\n';
}
