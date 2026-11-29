import type { WebHop } from '_models/Web';

/** Response headers that harden a page; their absence is worth a warning on the final response. */
export const securityHeaders = [
  'strict-transport-security',
  'content-security-policy',
  'x-content-type-options',
  'x-frame-options',
  'referrer-policy',
  'permissions-policy',
] as const;

export function missingSecurityHeaders(hop: WebHop): string[] {
  if (hop.status === null || hop.status >= 300) {
    return [];
  }

  return securityHeaders
    .filter((name) => !(name in hop.headers))
    .filter((name) => name !== 'strict-transport-security' || hop.url.startsWith('https:'));
}

export type CertificateHealth = 'ok' | 'soon' | 'expired' | 'untrusted';

export function certificateHealth(trusted: boolean, daysLeft: number): CertificateHealth {
  if (daysLeft < 0) {
    return 'expired';
  }
  if (!trusted) {
    return 'untrusted';
  }

  return daysLeft <= 14 ? 'soon' : 'ok';
}

export function normalizeUrlInput(value: string): string {
  return value.trim();
}

/** Redirect hops that downgrade from HTTPS to HTTP. */
export function downgrades(hops: readonly WebHop[]): boolean {
  return hops.some(
    (hop, index) => index > 0 && hop.url.startsWith('http:') && (hops[index - 1]?.url.startsWith('https:') ?? false),
  );
}
