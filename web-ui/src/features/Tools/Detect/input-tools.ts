/**
 * Tools that can start with text handed to them through the URL fragment (`#_i=…`): the destination of
 * smart paste in the command palette and of the "Send to" menu. The fragment never reaches a server.
 */
export const inputToolIds: readonly string[] = [
  'json-formatter',
  'jwt-decoder',
  'base64',
  'decode-anything',
  'url-encoder',
  'hash-generator',
  'timestamp-converter',
  'yaml-json',
  'csv-json',
  'json-to-types',
  'json-schema',
  'har-analyzer',
  'jsonpath',
  'escape-text',
  'invisible-characters',
  'identifier-case',
  'slugify',
  'xml-formatter',
  'nfe-xml-viewer',
  'sql-formatter',
  'postgres-explain',
  'log-viewer',
  'laravel-kit',
  'cpf-validator',
  'cnpj-validator',
  'cnpj-lookup',
  'cep-lookup',
  'boleto-validator',
  'nfe-access-key-validator',
  'pix-decoder',
  'cns-validator',
  'cron-explainer',
  'color-converter',
  'cidr-calculator',
  'base-converter',
  'http-inspector',
  'tls-check',
  'site-files',
  'domain-rdap',
  'reverse-dns',
  'curl-converter',
  'redactor',
  'certificate-decoder',
  'csr-decoder',
  'certificate-chain',
  'docker-compose-converter',
  'csp-analyzer',
  'document-mask',
];

export const MAX_HANDOFF_LENGTH = 6000;

export function handoffPath(path: string, text: string): string {
  return `${path}#${new URLSearchParams({ _i: text }).toString()}`;
}
