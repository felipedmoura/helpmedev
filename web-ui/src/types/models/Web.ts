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

export interface SiteFile {
  /** home, robots, sitemap, security or llms. */
  name: string;
  path: string;
  final_url: string | null;
  status: number | null;
  content_type: string | null;
  bytes: number;
  truncated: boolean;
  /** Third-party text of a 2xx response: display it as text, never as markup. */
  body: string | null;
  error: string | null;
  duration_ms: number;
}

export interface SiteFilesResult {
  origin: string;
  duration_ms: number;
  files: SiteFile[];
}
