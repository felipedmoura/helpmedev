export interface TlsSession {
  version: string;
  cipher_suite: string;
  alpn: string | null;
  ocsp_stapled: boolean;
}

export interface TlsTrust {
  trusted: boolean;
  hostname_matches: boolean;
  /** expired, not_yet_valid, unknown_authority, hostname_mismatch, incompatible_usage or invalid. */
  verify_error: string | null;
}

export interface TlsCertificate {
  subject: string;
  issuer: string;
  not_before: string;
  not_after: string;
  days_left: number;
  dns_names: string[];
  ip_addresses: string[];
  key_type: string;
  signature_algorithm: string;
  serial: string;
  sha256: string;
  is_ca: boolean;
  pem: string;
}

export interface TlsProtocol {
  name: string;
  supported: boolean;
}

export interface TlsCheckResult {
  host: string;
  port: number;
  duration_ms: number;
  /** Set when no session could be established: blocked_address, dns_failed, connect_failed, tls_failed, timeout. */
  error: string | null;
  session: TlsSession | null;
  trust: TlsTrust | null;
  chain: TlsCertificate[];
  protocols: TlsProtocol[];
}
