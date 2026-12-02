import { findTool } from '_features/Tools/registry';

import { detectTools } from './detect';
import { handoffPath, inputToolIds } from './input-tools';

describe('detectTools', () => {
  it.each([
    ['eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc-_', 'jwt-decoder'],
    ['{"a":1}', 'json-formatter'],
    ['1700000000', 'timestamp-converter'],
    ['2026-11-28T10:00:00Z', 'timestamp-converter'],
    ['529.982.247-25', 'cpf-validator'],
    ['11.222.333/0001-81', 'cnpj-validator'],
    ['11.222.333/0001-81', 'cnpj-lookup'],
    ['01001-000', 'cep-lookup'],
    ['#3b82f6', 'color-converter'],
    ['192.168.0.0/24', 'cidr-calculator'],
    ['8.8.8.8', 'reverse-dns'],
    ['H4sIAAAAAAAAA6tWKkotLg', 'decode-anything'],
    ['DB_PASSWORD=hunter2\nAWS=AKIAIOSFODNN7EXAMPLE', 'redactor'],
    ['docker run -p 80:80 nginx', 'docker-compose-converter'],
    ['user\u200B@example.com', 'invisible-characters'],
    ['*/5 * * * *', 'cron-explainer'],
    ['@daily', 'cron-explainer'],
    ['SELECT * FROM users', 'sql-formatter'],
    ['CREATE TABLE users (id int primary key)', 'laravel-kit'],
    ['{"level":"info","msg":"a"}\n{"level":"error","msg":"b"}', 'log-viewer'],
    ['[2026-11-29 10:42:01] production.ERROR: Boom', 'log-viewer'],
    ['{"log": {"version": "1.2", "entries": []}}', 'har-analyzer'],
    ['Seq Scan on users  (cost=0.00..18.50 rows=850 width=36)', 'postgres-explain'],
    ['<root><a/></root>', 'xml-formatter'],
    ['<nfeProc><NFe><infNFe Id="NFe1"></infNFe></NFe></nfeProc>', 'nfe-xml-viewer'],
    ['hello%20world', 'url-encoder'],
    ['https://example.com/a?b=1', 'url-encoder'],
    ['SGVsbG8sIHdvcmxkISBIZWxsbw==', 'base64'],
    ['name: x\nversion: 1', 'yaml-json'],
    ['curl -X POST https://a.dev -d x=1', 'curl-converter'],
    ["default-src 'self'; img-src *", 'csp-analyzer'],
  ])('recognizes %j', (text, id) => {
    expect(detectTools(text)).toContain(id);
  });

  it('does not react to ordinary search terms or numbers', () => {
    for (const text of ['json', 'uuid generator', 'cpf', 'hello world', '12345', 'abc', '{not json}']) {
      expect(detectTools(text)).toEqual([]);
    }
  });

  it('ranks the most specific tool first', () => {
    expect(detectTools('{"a":1}')[0]).toBe('json-formatter');
  });

  it('only names tools that exist and accept input', () => {
    for (const id of inputToolIds) {
      expect(findTool(id), id).toBeDefined();
    }
  });

  it('builds a handoff link that keeps the text in the fragment', () => {
    expect(handoffPath('/tools/json-formatter', '{"a": 1}')).toBe('/tools/json-formatter#_i=%7B%22a%22%3A+1%7D');
  });
});

describe('certificate detection', () => {
  it('recognizes certificates and requests but never forwards private keys', () => {
    expect(detectTools('-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----')).toEqual(
      expect.arrayContaining(['certificate-decoder', 'certificate-chain']),
    );
    expect(detectTools('-----BEGIN CERTIFICATE REQUEST-----\nMIIB\n-----END CERTIFICATE REQUEST-----')).toContain(
      'csr-decoder',
    );

    const key = detectTools('-----BEGIN PRIVATE KEY-----\nMIIB\n-----END PRIVATE KEY-----');

    expect(key).toEqual(['redactor']);
  });
});
