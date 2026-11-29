export interface TlsInfo {
  version: string;
  cipher_suite: string;
  trusted: boolean;
  verify_error: string | null;
  subject: string;
  issuer: string;
  not_before: string;
  not_after: string;
  days_left: number;
  dns_names: string[];
  key_type: string;
  signature_algorithm: string;
  serial: string;
  sha256: string;
  chain_length: number;
}

export interface WebHop {
  url: string;
  status: number | null;
  status_text: string | null;
  protocol: string | null;
  duration_ms: number;
  headers: Record<string, string>;
  location: string | null;
  error: string | null;
  tls: TlsInfo | null;
}

export interface WebInspectResult {
  url: string;
  final_url: string;
  duration_ms: number;
  too_many_redirects: boolean;
  hops: WebHop[];
}
