/**
 * Public REST contract of the server tools, as shown in the integration panel. Mirrors docs/api/openapi.yaml;
 * `endpoints.test.ts` checks every server tool of the registry has an entry and that the paths match `_api/routes`.
 */

export interface EndpointField {
  name: string;
  /** Language-neutral type label, e.g. `string`, `string[]`. */
  type: string;
  required: boolean;
}

export interface ServerEndpoint {
  /** Id of the web tool that owns the route; also the key of its texts in the `integration` namespace. */
  id: string;
  /** Path after the API base (`/api/v1`). */
  path: string;
  fields: readonly EndpointField[];
  /** Request body example. */
  request: Record<string, unknown>;
  /** `data` of a 200 response. */
  response: Record<string, unknown>;
  /** Requests per minute per IP by default (an environment variable on the API raises or lowers it). */
  perMinute: number;
  /** Whether the input is disclosed to a third party (registry, BrasilAPI) to answer. */
  thirdParty: boolean;
  /** Whether the API can answer 503 `service_unavailable` (the DNS service is down). */
  mayBeUnavailable: boolean;
  /** Method of `HelpMeDev` (Laravel facade) and its argument as PHP source. */
  laravel: { method: string; args: string; use: string };
}

export const validationErrorExample = {
  message: 'The hostname field must be a public domain name.',
  code: 'validation_failed',
  request_id: '9f1c2a7e-5b1d-4c0a-8f3e-2d6b7a1c0e44',
  errors: { hostname: ['The hostname field must be a public domain name.'] },
} as const;

export const rateLimitedExample = {
  message: 'Too many requests. Try again in 17 seconds.',
  code: 'rate_limited',
  request_id: '9f1c2a7e-5b1d-4c0a-8f3e-2d6b7a1c0e45',
} as const;

export const unavailableExample = {
  message: 'The DNS service is temporarily unavailable.',
  code: 'service_unavailable',
  request_id: '9f1c2a7e-5b1d-4c0a-8f3e-2d6b7a1c0e46',
} as const;

const dnsLookup: ServerEndpoint = {
  id: 'dns-lookup',
  path: '/tools/dns/lookup',
  fields: [
    { name: 'hostname', type: 'string', required: true },
    { name: 'types', type: 'string[]', required: true },
  ],
  request: { hostname: 'example.com', types: ['MX', 'TXT'] },
  response: {
    hostname: 'example.com',
    cached: false,
    duration_ms: 38,
    results: [
      { type: 'MX', status: 'ok', records: [{ value: 'mail.example.com', priority: 10 }] },
      { type: 'TXT', status: 'ok', records: [{ value: 'v=spf1 -all', priority: null }] },
    ],
  },
  perMinute: 20,
  thirdParty: false,
  mayBeUnavailable: true,
  laravel: {
    method: 'dnsLookup',
    args: "'example.com', [DnsRecordType::Mx, DnsRecordType::Txt]",
    use: 'HelpMeDev\\Laravel\\Network\\Enums\\DnsRecordType',
  },
};

const reverseDns: ServerEndpoint = {
  id: 'reverse-dns',
  path: '/tools/dns/reverse',
  fields: [{ name: 'ip', type: 'string', required: true }],
  request: { ip: '1.1.1.1' },
  response: {
    ip: '1.1.1.1',
    status: 'ok',
    cached: false,
    duration_ms: 21,
    names: [{ name: 'one.one.one.one', confirmed: true }],
  },
  perMinute: 20,
  thirdParty: false,
  mayBeUnavailable: true,
  laravel: { method: 'reverseDns', args: "'1.1.1.1'", use: '' },
};

const domainRdap: ServerEndpoint = {
  id: 'domain-rdap',
  path: '/tools/domain/rdap',
  fields: [{ name: 'hostname', type: 'string', required: true }],
  request: { hostname: 'example.com' },
  response: {
    outcome: 'found',
    domain: 'example.com',
    cached: false,
    registrar: 'RESERVED-Internet Assigned Numbers Authority',
    status: ['client delete prohibited', 'client transfer prohibited'],
    registered_at: '1995-08-14T04:00:00Z',
    expires_at: '2027-08-13T04:00:00Z',
    updated_at: '2026-08-14T07:01:44Z',
    nameservers: ['a.iana-servers.net', 'b.iana-servers.net'],
    dnssec: true,
    source: 'rdap.verisign.com',
  },
  perMinute: 10,
  thirdParty: true,
  mayBeUnavailable: false,
  laravel: { method: 'domainRdap', args: "'example.com'", use: '' },
};

const cepLookup: ServerEndpoint = {
  id: 'cep-lookup',
  path: '/tools/br/cep',
  fields: [{ name: 'cep', type: 'string', required: true }],
  request: { cep: '01001-000' },
  response: {
    outcome: 'found',
    cep: '01001000',
    cached: false,
    state: 'SP',
    city: 'São Paulo',
    neighborhood: 'Sé',
    street: 'Praça da Sé',
    ibge_city: '3550308',
    latitude: null,
    longitude: null,
    source: 'correios',
  },
  perMinute: 20,
  thirdParty: true,
  mayBeUnavailable: false,
  laravel: { method: 'cep', args: "'01001-000'", use: '' },
};

const cnpjLookup: ServerEndpoint = {
  id: 'cnpj-lookup',
  path: '/tools/br/cnpj',
  fields: [{ name: 'cnpj', type: 'string', required: true }],
  request: { cnpj: '00.000.000/0001-91' },
  response: {
    outcome: 'found',
    cnpj: '00000000000191',
    cached: false,
    legal_name: 'BANCO DO BRASIL SA',
    trade_name: null,
    status: 'ATIVA',
    status_date: '2005-11-03',
    status_reason: null,
    opened_on: '1966-08-01',
    branch: 'MATRIZ',
    legal_nature: 'Sociedade de Economia Mista',
    size: 'DEMAIS',
    share_capital: 120000000000,
    main_activity: { code: '6422100', description: 'Bancos múltiplos, com carteira comercial' },
    secondary_activities: [{ code: '6499999', description: 'Outras atividades de serviços financeiros' }],
    address: {
      street: 'SAUN QUADRA 5 LOTE B',
      number: 'S/N',
      complement: null,
      district: 'ASA NORTE',
      city: 'BRASILIA',
      state: 'DF',
      cep: '70040912',
    },
    phone: null,
    email: null,
    simples: false,
    mei: false,
    partners: [{ name: 'FULANO DE TAL', role: 'Diretor', since: '2020-01-01', age_range: '41 a 50 anos' }],
  },
  perMinute: 20,
  thirdParty: true,
  mayBeUnavailable: false,
  laravel: { method: 'cnpj', args: "'00.000.000/0001-91'", use: '' },
};

const httpInspector: ServerEndpoint = {
  id: 'http-inspector',
  path: '/tools/web/inspect',
  fields: [{ name: 'url', type: 'string', required: true }],
  request: { url: 'http://example.com' },
  response: {
    url: 'http://example.com',
    final_url: 'https://example.com/',
    duration_ms: 142,
    too_many_redirects: false,
    hops: [
      {
        url: 'http://example.com',
        status: 301,
        status_text: 'Moved Permanently',
        protocol: 'HTTP/1.1',
        duration_ms: 48,
        headers: { location: 'https://example.com/', server: 'ECS' },
        location: 'https://example.com/',
        error: null,
        tls: null,
      },
      {
        url: 'https://example.com/',
        status: 200,
        status_text: 'OK',
        protocol: 'HTTP/2.0',
        duration_ms: 94,
        headers: { 'content-type': 'text/html', 'strict-transport-security': 'max-age=31536000' },
        location: null,
        error: null,
        tls: {
          version: 'TLS 1.3',
          cipher_suite: 'TLS_AES_128_GCM_SHA256',
          trusted: true,
          verify_error: null,
          subject: 'example.com',
          issuer: 'DigiCert Global G2 TLS RSA SHA256 2020 CA1',
          not_before: '2026-01-15T00:00:00Z',
          not_after: '2027-02-14T23:59:59Z',
          days_left: 75,
          dns_names: ['example.com', 'www.example.com'],
          key_type: 'RSA 2048',
          signature_algorithm: 'SHA256-RSA',
          serial: '0a1b2c3d',
          sha256: '9d6f…c1e2',
          chain_length: 3,
        },
      },
    ],
  },
  perMinute: 10,
  thirdParty: false,
  mayBeUnavailable: true,
  laravel: { method: 'inspectUrl', args: "'example.com'", use: '' },
};

const tlsCheck: ServerEndpoint = {
  id: 'tls-check',
  path: '/tools/tls/check',
  fields: [
    { name: 'hostname', type: 'string', required: true },
    { name: 'port', type: 'integer', required: false },
  ],
  request: { hostname: 'example.com', port: 443 },
  response: {
    host: 'example.com',
    port: 443,
    duration_ms: 187,
    error: null,
    session: { version: 'TLS 1.3', cipher_suite: 'TLS_AES_128_GCM_SHA256', alpn: 'h2', ocsp_stapled: false },
    trust: { trusted: true, hostname_matches: true, verify_error: null },
    chain: [
      {
        subject: 'CN=example.com',
        issuer: 'CN=DigiCert Global G2 TLS RSA SHA256 2020 CA1,O=DigiCert Inc,C=US',
        not_before: '2026-01-15T00:00:00Z',
        not_after: '2027-02-14T23:59:59Z',
        days_left: 75,
        dns_names: ['example.com', 'www.example.com'],
        ip_addresses: [],
        key_type: 'RSA 2048',
        signature_algorithm: 'SHA256-RSA',
        serial: '0A1B2C3D',
        sha256: '9d6f…c1e2',
        is_ca: false,
        pem: '-----BEGIN CERTIFICATE-----\n…\n-----END CERTIFICATE-----\n',
      },
    ],
    protocols: [
      { name: 'TLS 1.0', supported: false },
      { name: 'TLS 1.1', supported: false },
      { name: 'TLS 1.2', supported: true },
      { name: 'TLS 1.3', supported: true },
    ],
  },
  perMinute: 10,
  thirdParty: false,
  mayBeUnavailable: true,
  laravel: { method: 'tlsCheck', args: "'example.com'", use: '' },
};

const siteFiles: ServerEndpoint = {
  id: 'site-files',
  path: '/tools/web/files',
  fields: [{ name: 'url', type: 'string', required: true }],
  request: { url: 'https://example.com' },
  response: {
    origin: 'https://example.com',
    duration_ms: 241,
    files: [
      {
        name: 'robots',
        path: '/robots.txt',
        final_url: 'https://example.com/robots.txt',
        status: 200,
        content_type: 'text/plain',
        bytes: 54,
        truncated: false,
        body: 'User-agent: *\nDisallow: /admin\nSitemap: https://example.com/sitemap.xml\n',
        error: null,
        duration_ms: 63,
      },
      {
        name: 'security',
        path: '/.well-known/security.txt',
        final_url: 'https://example.com/.well-known/security.txt',
        status: 404,
        content_type: 'text/html',
        bytes: 0,
        truncated: false,
        body: null,
        error: null,
        duration_ms: 41,
      },
    ],
  },
  perMinute: 10,
  thirdParty: false,
  mayBeUnavailable: true,
  laravel: { method: 'siteFiles', args: "'example.com'", use: '' },
};

/** Endpoint of each web tool that calls the API. The e-mail check reads DNS through the lookup route. */
export const serverEndpoints: Readonly<Record<string, ServerEndpoint>> = {
  'dns-lookup': dnsLookup,
  'email-auth-check': dnsLookup,
  'reverse-dns': reverseDns,
  'domain-rdap': domainRdap,
  'cep-lookup': cepLookup,
  'cnpj-lookup': cnpjLookup,
  'http-inspector': httpInspector,
  'tls-check': tlsCheck,
  'site-files': siteFiles,
};
