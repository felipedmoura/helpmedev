import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import * as core from '../dist/index.js';

const cli = fileURLToPath(new URL('../bin/helpmedev.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

test('exports the documented API', () => {
  for (const name of ['isValidCpf', 'generateCnpj', 'buildPix', 'parseBoleto', 'cidr', 'totp', 'analyzeSpf', 'decodeJwt', 'jsonToTypes']) {
    assert.equal(typeof core[name], 'function', name);
  }
});

test('developer tools added in 2026-11', async () => {
  assert.equal(core.satisfies(core.parseVersion('1.4.2'), core.parseRange('^1.2', 'npm').sets), true);
  assert.match(core.runToCompose('docker run -d -p 8080:80 --name web nginx:1.27').output ?? '', /8080:80/);
  assert.equal(core.redact('mail ana@example.com', new Set(core.redactGroups)).text, 'mail [EMAIL_1]');
  assert.equal(core.findSpecialChars('a\u200Bb').length, 1);
  assert.equal(core.parseExplain('Seq Scan on users  (cost=0.00..18.50 rows=850 width=36)').ok, true);
  assert.equal(core.parseLogs('{"level":"error","msg":"x"}')[0].level, 'error');
  assert.equal(core.parseHar('{"log":{"entries":[]}}').ok, true);

  const table = core.parseCreateTable('CREATE TABLE posts (id bigserial primary key, title varchar(120) not null)');
  assert.equal(table.ok, true);
  assert.match(core.generateLaravel(table.table)[0].code, /\$table->string\('title', 120\);/);
  assert.equal((await core.decodeLayers('aGVsbG8gd29ybGQ=')).final, 'hello world');
});

test('documents', () => {
  assert.equal(core.isValidCpf('529.982.247-25'), true);
  assert.equal(core.isValidCpf('111.111.111-11'), false);

  for (let index = 0; index < 20; index += 1) {
    assert.equal(core.isValidCnpj(core.generateCnpj({ alphanumeric: true })), true);
    assert.equal(core.isValidCns(core.generateCns()), true);
  }

  assert.equal(core.maskDocuments('52998224725\n11222333000181', 'format'), '529.982.247-25\n11.222.333/0001-81');
});

test('Pix round trip keeps a valid CRC', () => {
  const built = core.buildPix({ key: 'ana@example.com', name: 'Ana Souza', city: 'Recife', amount: '12,50' });

  assert.equal(built.ok, true);
  assert.match(built.code, /6304[0-9A-F]{4}$/);
  assert.equal(core.parsePix(built.code)?.crcValid, true);
  assert.equal(core.parsePix(built.code)?.amount, '12.50');
});

test('dates, cron and networks', () => {
  assert.equal(core.businessDaysBetween(core.parseIsoDate('2026-04-27'), core.parseIsoDate('2026-05-01')), 3);
  assert.equal(core.toIsoDate(core.easterSunday(2026)), '2026-04-05');

  const cron = core.parseCron('0 9 * * 1-5');
  assert.equal(cron.ok, true);
  assert.equal(core.nextRuns(cron.schedule, new Date('2026-03-06T10:00:00'), 2).length, 2);

  assert.equal(core.cidr('192.168.10.37/22').network, '192.168.8.0');
  assert.equal(core.cidr('300.1.1.1/8'), null);
});

test('TOTP matches RFC 6238', async () => {
  assert.equal(await core.totp(new TextEncoder().encode('12345678901234567890'), 59_000, 30, 8), '94287082');
});

test('converters', () => {
  assert.equal(core.slugify('Olá, Mundo!'), 'ola-mundo');
  assert.equal(core.toIdentifier('HTTPServerError', 'snake'), 'http_server_error');
  assert.deepEqual(JSON.parse(core.yamlToJson('a: 1\nb: [x]').output), { a: 1, b: ['x'] });
  assert.match(core.formatSql('select a from t', 'sql', true).output, /SELECT/);
  assert.equal(core.parseInBase('ff', 16), 255n);
});

test('CLI validates and generates documents', () => {
  assert.equal(run('cpf', 'validate', '529.982.247-25').status, 0);
  assert.equal(run('cpf', 'validate', '123').status, 1);

  const generated = run('cnpj', 'generate', '--count', '3').stdout.trim().split('\n');

  assert.equal(generated.length, 3);
  assert.ok(generated.every((value) => core.isValidCnpj(value)));
});

test('CLI builds and decodes a Pix code', () => {
  const code = run('pix', 'build', 'ana@example.com', 'Ana Souza', 'Recife', '9.90').stdout.trim();
  const decoded = run('pix', 'decode', code);

  assert.equal(decoded.status, 0);
  assert.equal(JSON.parse(decoded.stdout).amount, '9.90');
});

test('CLI conversions', () => {
  assert.equal(run('base', 'ff', '16', '2').stdout.trim(), '11111111');
  assert.equal(run('slug', 'Olá', 'Mundo').stdout.trim(), 'ola-mundo');
  assert.equal(JSON.parse(run('cidr', '10.0.0.0/8', '--json').stdout).network, '10.0.0.0');
  assert.match(run('curl', 'curl -X POST https://a.dev -d x=1', '--to', 'python').stdout, /requests\.request/);
  assert.equal(run('color', '#000000', '#ffffff', '--json').stdout.includes('"contrast": 21'), true);
  assert.equal(run('hash', 'SHA-256', 'abc').stdout.trim(), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('CLI reports problems with exit code 1', () => {
  assert.equal(run('nope').status, 1);
  assert.equal(run('cron', '* * *').status, 1);
  assert.equal(run('base', 'zz', '10', '2').status, 1);
  assert.match(run('--help').stdout, /helpmedev <command>/);
  assert.equal(run('cpf', 'validate').status, 1);
});

test('declarations resolve for consumers', () => {
  execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'test/consumer/tsconfig.json'], { stdio: 'pipe' });
});

test('agent tools share the envelope with the web app', async () => {
  assert.ok(core.agentTools.length >= 30);
  assert.deepEqual(await core.executeAgentTool(core.agentTools, 'json_format', { json: '[1, 2]', minify: true }), { ok: true, tool: 'json_format', data: { output: '[1,2]' } });
  assert.equal((await core.executeAgentTool(core.agentTools, 'json_format', {})).error.code, 'invalid_input');
  assert.ok(core.agentToolDescriptors.some((tool) => tool.name === 'dns_lookup' && tool.runtime === 'server'));
});

test('CLI lists and calls agent tools', () => {
  assert.match(run('tools').stdout, /^json_format\s/m);

  const called = run('call', 'br_document_validate', '{"kind":"cpf","values":["529.982.247-25"]}');

  assert.equal(called.status, 0);
  assert.equal(JSON.parse(called.stdout).data.valid, 1);
  assert.equal(run('call', 'json_format', '{"json":"{"}').status, 1);
  assert.equal(run('call', 'json_format', 'not json').status, 1);
});

/** Runs the stdio MCP server, sends one message per line and collects the responses by id. */
function mcpSession(messages) {
  const result = spawnSync(process.execPath, [cli, 'mcp'], { input: `${messages.map((message) => JSON.stringify(message)).join('\n')}\n{broken\n`, encoding: 'utf8' });
  const responses = result.stdout.trim().split('\n').map((line) => JSON.parse(line));

  return { status: result.status, stderr: result.stderr, byId: new Map(responses.map((response) => [response.id, response])), responses };
}

test('MCP over stdio speaks both protocol eras', () => {
  const meta = { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {} };
  const session = mcpSession([
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'server/discover', params: { _meta: meta } },
    { jsonrpc: '2.0', id: 3, method: 'tools/list', params: { _meta: meta } },
    { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { _meta: meta, name: 'cidr_calculate', arguments: { cidr: '10.0.0.0/22' } } },
    { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { _meta: meta, name: 'cidr_calculate', arguments: { cidr: 'nope' } } },
    { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { _meta: meta, name: 'dns_lookup', arguments: {} } },
    { jsonrpc: '2.0', id: 7, method: 'resources/read', params: { _meta: meta, uri: 'helpmedev://guide' } },
    { jsonrpc: '2.0', id: 8, method: 'prompts/get', params: { _meta: meta, name: 'triage_logs', arguments: { log: 'ERROR boom' } } },
    { jsonrpc: '2.0', id: 9, method: 'tools/list', params: { _meta: { ...meta, 'io.modelcontextprotocol/protocolVersion': '1999-01-01' } } },
    { jsonrpc: '2.0', id: 10, method: 'nope' },
  ]);

  assert.equal(session.status, 0);
  assert.match(session.stderr, /MCP server/);
  assert.equal(session.byId.get(1).result.protocolVersion, '2025-06-18');
  assert.deepEqual(session.byId.get(2).result.supportedVersions.slice(0, 2), ['2026-07-28', '2025-11-25']);
  assert.equal(session.byId.get(2).result.resultType, 'complete');

  const tools = session.byId.get(3).result;
  assert.equal(tools.cacheScope, 'public');
  assert.ok(tools.tools.every((tool) => tool.inputSchema.type === 'object' && tool.annotations.readOnlyHint === true));

  const call = session.byId.get(4).result;
  assert.equal(call.isError, false);
  assert.equal(call.structuredContent.network, '10.0.0.0');
  assert.deepEqual(JSON.parse(call.content[0].text), call.structuredContent);

  assert.equal(session.byId.get(5).result.isError, true);
  assert.match(JSON.parse(session.byId.get(5).result.content[0].text).hint, /prefix/);
  assert.equal(session.byId.get(6).error.code, -32602);
  assert.match(session.byId.get(7).result.contents[0].text, /envelope/);
  assert.match(session.byId.get(8).result.messages[0].content.text, /redact_sensitive_data/);
  assert.equal(session.byId.get(9).error.code, -32022);
  assert.equal(session.byId.get(10).error.code, -32601);
  // One response per request: the notification got none, the unparsable line got a parse error.
  assert.equal(session.responses.length, 11);
  assert.equal(session.byId.get(null).error.code, -32700);
});

test('verifies JWT signatures from the API and the CLI', async () => {
  const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
  const enc = (value) => b64url(JSON.stringify(value));
  const input = `${enc({ alg: 'HS256' })}.${enc({ sub: '1' })}`;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('s3cret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const token = `${input}.${b64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(input)))}`;

  assert.deepEqual(await core.verifyJwt(token, 's3cret'), { ok: true, valid: true, alg: 'HS256' });
  assert.equal((await core.verifyJwt(token, 'nope')).valid, false);

  const good = run('jwt', token, '--key', 's3cret');
  assert.equal(good.status, 0);
  assert.match(good.stdout, /"signature": "valid"/);

  const bad = run('jwt', token, '--key', 'wrong');
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /"signature": "invalid"/);
});

test('renders Markdown as safe HTML', () => {
  assert.equal(core.markdownToHtml('**a** <b>x</b> [y](javascript:alert(1))'), '<p><strong>a</strong> &lt;b&gt;x&lt;/b&gt; y</p>');
  assert.ok(core.agentTools.some((tool) => tool.name === 'jwt_verify'));
  assert.ok(core.agentTools.some((tool) => tool.name === 'markdown_to_html'));
});
