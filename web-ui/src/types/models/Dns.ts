import type { DnsLookupStatus } from '_enums/Dns/DnsLookupStatus';
import type { DnsRecordType } from '_enums/Dns/DnsRecordType';

export interface DnsRecord {
  value: string;
  priority: number | null;
}

export interface DnsTypeResult {
  type: DnsRecordType;
  status: DnsLookupStatus;
  records: DnsRecord[];
}

export interface DnsLookupResult {
  hostname: string;
  cached: boolean;
  duration_ms: number;
  results: DnsTypeResult[];
}
