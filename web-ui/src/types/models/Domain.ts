export type RdapOutcome = 'found' | 'not_registered' | 'unsupported_tld';

export interface DomainRdapResult {
  outcome: RdapOutcome;
  domain: string;
  cached: boolean;
  registrar: string | null;
  status: string[];
  registered_at: string | null;
  expires_at: string | null;
  updated_at: string | null;
  nameservers: string[];
  dnssec: boolean | null;
  source: string | null;
}
