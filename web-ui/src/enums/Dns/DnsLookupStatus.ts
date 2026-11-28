/** Mirrors App\Enums\Dns\DnsLookupStatus on the API. */
export enum DnsLookupStatus {
  Ok = 'ok',
  NoRecords = 'no_records',
  NotFound = 'not_found',
  Timeout = 'timeout',
  Failed = 'failed',
}

export const DnsLookupStatusInfo: Record<DnsLookupStatus, { tone: 'ok' | 'muted' | 'warn' | 'danger' }> = {
  [DnsLookupStatus.Ok]: { tone: 'ok' },
  [DnsLookupStatus.NoRecords]: { tone: 'muted' },
  [DnsLookupStatus.NotFound]: { tone: 'muted' },
  [DnsLookupStatus.Timeout]: { tone: 'warn' },
  [DnsLookupStatus.Failed]: { tone: 'danger' },
};
