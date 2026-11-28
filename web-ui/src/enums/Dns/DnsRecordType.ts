/** Mirrors App\Enums\Dns\DnsRecordType on the API. */
export enum DnsRecordType {
  A = 'A',
  AAAA = 'AAAA',
  CNAME = 'CNAME',
  MX = 'MX',
  NS = 'NS',
  TXT = 'TXT',
}

export const dnsRecordTypes = Object.values(DnsRecordType);
