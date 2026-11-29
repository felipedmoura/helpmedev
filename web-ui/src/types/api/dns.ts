import type { DnsRecordType } from '_enums/Dns/DnsRecordType';

export interface DnsLookupReq {
  hostname: string;
  types: DnsRecordType[];
}

export interface DnsReverseReq {
  ip: string;
}
