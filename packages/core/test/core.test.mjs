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
