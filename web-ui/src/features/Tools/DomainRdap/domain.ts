/** Accepts a domain, a URL or an e-mail address and returns the bare host name. */
export function normalizeDomainInput(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/^[^@/]*@/, '')
    .replace(/[/?#:].*$/, '')
    .replace(/^www\./, '')
    .replace(/\.$/, '');
}

export type Urgency = 'expired' | 'soon' | 'ok';

/** Days from `now` to `iso`, rounded up (negative once passed); `null` for missing or invalid dates. */
export function daysUntil(iso: string | null, now: number): number | null {
  const time = iso ? Date.parse(iso) : Number.NaN;

  return Number.isNaN(time) ? null : Math.ceil((time - now) / 86_400_000);
}

export function expiryUrgency(days: number): Urgency {
  return days < 0 ? 'expired' : days <= 30 ? 'soon' : 'ok';
}

/** EPP status codes that matter to owners, mapped to a translation key suffix. */
export const statusLabels: Record<string, string> = {
  ok: 'ok',
  active: 'ok',
  inactive: 'inactive',
  'client hold': 'hold',
  'server hold': 'hold',
  'pending delete': 'pendingDelete',
  'redemption period': 'redemption',
  'client transfer prohibited': 'transferLock',
  'server transfer prohibited': 'transferLock',
  'client update prohibited': 'updateLock',
  'server update prohibited': 'updateLock',
  'client delete prohibited': 'deleteLock',
  'server delete prohibited': 'deleteLock',
};
