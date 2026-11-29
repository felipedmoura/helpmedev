import { formatColors, parseColor, contrastRatio, wcagLevels } from './color';
import { Locale } from '_enums/Locale';

import { analyzeCsp } from './csp';
import { parseCurl, renderCurl, shellSplit } from './curl';
import { httpStatuses, searchStatuses } from './httpStatus';
import { csvToJson, jsonToCsv, jsonToYaml, parseCsv, yamlToJson } from './convert';
import { explainField, nextRuns, parseCron } from './cron';
import { diffLines, toUnifiedDiff } from './diff';
import { ksuid, nanoId, ulid } from './ids';
import { base32Decode, base32Encode, otpauthUri, totp } from './totp';
import { cidr, formatIpv6, parseIpv6, permissionsToOctal, permissionsToSymbolic, type Permissions } from './network';
import { convertDataSize, parseInBase, toBase } from './numbers';
import { escapeText } from './escape';
import { convertIdentifiers, slugify, toIdentifier } from './identifiers';
import { formatSql, formatXml } from './markup';
import { jsonToTypes } from './types';

const output = (result: { ok: boolean; output?: string; error?: string }) =>
  result.ok ? result.output : `ERR:${result.error ?? ''}`;

describe('yaml and json', () => {
  it('converts both ways', () => {
    expect(JSON.parse(output(yamlToJson('a: 1\nb:\n  - x\n  - true')) ?? '')).toEqual({ a: 1, b: ['x', true] });
    expect(output(jsonToYaml('{"a":1,"b":["x"]}'))).toBe('a: 1\nb:\n  - x\n');
  });

  it('reports errors instead of throwing', () => {
    expect(output(yamlToJson('a: [1, 2'))).toMatch(/^ERR:/);
    expect(output(jsonToYaml('{oops'))).toMatch(/^ERR:/);
  });
});

describe('csv', () => {
  it('parses quotes, escaped quotes and line breaks inside cells', () => {
    expect(parseCsv('a,b\r\n"x, y","he said ""hi"""\n"multi\nline",z', ',')).toEqual([
      ['a', 'b'],
      ['x, y', 'he said "hi"'],
      ['multi\nline', 'z'],
    ]);
  });

  it('converts to JSON with or without a header', () => {
    expect(JSON.parse(output(csvToJson('n,a\nAda,36', ',', true)) ?? '')).toEqual([{ n: 'Ada', a: '36' }]);
    expect(JSON.parse(output(csvToJson('1;2', ';', false)) ?? '')).toEqual([['1', '2']]);
  });

  it('flattens nested JSON into dotted columns and quotes when needed', () => {
    expect(output(jsonToCsv('[{"a":{"b":1},"c":"x,y"},{"a":{"b":2},"d":null}]', ','))).toBe('a.b,c,d\n1,"x,y",\n2,,');
  });
});

describe('jsonToTypes', () => {
  const sample =
    '{"id":1,"name":"Ada","score":1.5,"tags":["a"],"owner":{"id":2},"items":[{"sku":"x","qty":1},{"sku":"y"}]}';

  it('generates TypeScript with optional fields from merged array items', () => {
    const ts = output(jsonToTypes(sample, 'typescript')) ?? '';

    expect(ts).toContain('export interface Root {');
    expect(ts).toContain('  score: number;');
    expect(ts).toContain('  tags: string[];');
    expect(ts).toContain('  items: Item[];');
    expect(ts).toContain('export interface Item {\n  sku: string;\n  qty?: number;\n}');
  });

  it('generates Zod, Go, PHP and Python', () => {
    expect(output(jsonToTypes(sample, 'zod'))).toContain('qty: z.number().int().optional(),');
    expect(output(jsonToTypes(sample, 'go'))).toContain('ID int64 `json:"id"`');
    expect(output(jsonToTypes(sample, 'go'))).toContain('Qty *int64 `json:"qty,omitempty"`');
    expect(output(jsonToTypes(sample, 'php'))).toContain('final readonly class Root');
    expect(output(jsonToTypes(sample, 'php'))).toContain('public ?int $qty = null,');
    expect(output(jsonToTypes(sample, 'python'))).toContain('class Item:\n    sku: str\n    qty: int | None = None');
  });

  it('rejects scalars and invalid JSON', () => {
    expect(output(jsonToTypes('42', 'typescript'))).toBe('ERR:rootNotObject');
    expect(output(jsonToTypes('{', 'typescript'))).toMatch(/^ERR:/);
  });
});

describe('escapeText', () => {
  it.each([
    ['html', 'a & <b> "c"', 'a &amp; &lt;b&gt; &quot;c&quot;'],
    ['javascript', "it's\n", "it\\'s\\n"],
    ['json', 'say "hi"\n', 'say \\"hi\\"\\n'],
    ['unicode', 'é', '\\u00e9'],
    ['regex', 'a.b*c', 'a\\.b\\*c'],
    ['sql', "O'Brien", "O''Brien"],
    ['csv', 'a"b', '"a""b"'],
    ['shell', "it's", "'it'\\''s'"],
  ] as const)('round-trips %s', (format, plain, escaped) => {
    expect(output(escapeText(plain, format, 'escape'))).toBe(escaped);
    expect(output(escapeText(escaped, format, 'unescape'))).toBe(plain);
  });

  it('decodes numeric and named HTML entities, leaving unknown ones', () => {
    expect(output(escapeText('&#233; &#xe9; &copy; &amp;lt;', 'html', 'unescape'))).toBe('é é &copy; &lt;');
  });
});

describe('identifiers', () => {
  it('splits mixed styles and acronyms', () => {
    expect(toIdentifier('HTTPServerError', 'snake')).toBe('http_server_error');
    expect(toIdentifier('user_account-id', 'camel')).toBe('userAccountId');
    expect(toIdentifier('my component name', 'constant')).toBe('MY_COMPONENT_NAME');
    expect(convertIdentifiers('a_b\nc-d', 'pascal')).toBe('AB\nCD');
  });

  it('slugifies with accents removed', () => {
    expect(slugify('  Olá, Mundo! É ação  ')).toBe('ola-mundo-e-acao');
    expect(slugify('A B', '_')).toBe('a_b');
  });
});

describe('formatters', () => {
  it('pretty-prints and minifies XML, and reports malformed XML', () => {
    const xml = '<?xml version="1.0"?><a x="1"><b>t &amp; u</b><c/></a>';

    expect(output(formatXml(xml, 'pretty'))).toBe(
      '<?xml version="1.0"?>\n<a x="1">\n  <b>t &amp; u</b>\n  <c />\n</a>',
    );
    expect(output(formatXml('<a>\n  <b>t</b>\n</a>', 'minify'))).toBe('<a><b>t</b></a>');
    expect(output(formatXml('<a><b></a>', 'pretty'))).toMatch(/^ERR:/);
  });

  it('formats SQL with the chosen keyword case', () => {
    expect(output(formatSql('select a from t where x=1', 'sql', true))).toBe('SELECT\n  a\nFROM\n  t\nWHERE\n  x = 1');
    expect(output(formatSql('select a from t', 'sql', false))).toContain('select');
  });
});

describe('cron', () => {
  const at = (iso: string) => new Date(iso);

  it('parses fields, names, steps, ranges and aliases', () => {
    const parsed = parseCron('*/15 9-17 * JAN,mar mon-fri');

    expect(parsed.ok && parsed.schedule.minute.values).toEqual([0, 15, 30, 45]);
    expect(parsed.ok && parsed.schedule.hour.values).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(parsed.ok && parsed.schedule.month.values).toEqual([1, 3]);
    expect(parsed.ok && parsed.schedule.dayOfWeek.values).toEqual([1, 2, 3, 4, 5]);
    expect(parseCron('@daily').ok).toBe(true);
    expect(parseCron('* * * * 7').ok && parseCron('* * * * 7')).toMatchObject({
      schedule: { dayOfWeek: { values: [0] } },
    });
  });

  it('rejects malformed expressions', () => {
    expect(parseCron('* * * *')).toEqual({ ok: false, error: 'fields' });
    expect(parseCron('61 * * * *')).toEqual({ ok: false, error: 'range' });
    expect(parseCron('*/0 * * * *')).toEqual({ ok: false, error: 'syntax' });
    expect(parseCron('a * * * *')).toEqual({ ok: false, error: 'syntax' });
  });

  it('lists the next runs, using OR when both day fields are restricted', () => {
    const everyHour = parseCron('0 * * * *');
    const start = at('2026-03-10T10:20:00');

    expect(everyHour.ok && nextRuns(everyHour.schedule, start, 2).map((d) => d.getHours())).toEqual([11, 12]);

    const orRule = parseCron('0 0 13 * 5');

    // Friday the 13th rule is "13th OR Friday": 2026-03-13 is a Friday, so 03-13 appears once.
    expect(orRule.ok && nextRuns(orRule.schedule, at('2026-03-10T00:00:00'), 2).map((d) => d.getDate())).toEqual([
      13, 20,
    ]);

    const never = parseCron('0 0 30 2 *');

    expect(never.ok && nextRuns(never.schedule, start, 1)).toEqual([]);
  });

  it('classifies fields for explanations', () => {
    const parsed = parseCron('*/5 1,2 3-5 * 1');

    expect(parsed.ok && explainField(parsed.schedule.minute)).toEqual({ kind: 'step', step: 5 });
    expect(parsed.ok && explainField(parsed.schedule.hour)).toEqual({ kind: 'list', list: [1, 2] });
    expect(parsed.ok && explainField(parsed.schedule.dayOfMonth)).toEqual({ kind: 'range', from: 3, to: 5 });
    expect(parsed.ok && explainField(parsed.schedule.month)).toEqual({ kind: 'any' });
    expect(parsed.ok && explainField(parsed.schedule.dayOfWeek)).toEqual({ kind: 'single', from: 1 });
  });
});

describe('colors', () => {
  it('parses hex, rgb and hsl and formats every notation', () => {
    expect(parseColor('#3b82f6')).toEqual({ r: 59, g: 130, b: 246, a: 1 });
    expect(parseColor('#fff8')).toEqual({ r: 255, g: 255, b: 255, a: 0.5333333333333333 });
    expect(parseColor('rgb(10 20 30 / 50%)')).toEqual({ r: 10, g: 20, b: 30, a: 0.5 });
    expect(parseColor('hsl(0 100% 50%)')).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(parseColor('nope')).toBeNull();

    const red = formatColors({ r: 255, g: 0, b: 0, a: 1 });

    expect(red.hex).toBe('#ff0000');
    expect(red.hsl).toBe('hsl(0 100% 50%)');
    expect(red.oklch).toBe('oklch(62.8% 0.258 29)');
  });

  it('computes WCAG contrast', () => {
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const white = { r: 255, g: 255, b: 255, a: 1 };

    expect(contrastRatio(black, white)).toBeCloseTo(21, 5);
    expect(wcagLevels(4.6)).toEqual({ aaNormal: true, aaLarge: true, aaaNormal: false, aaaLarge: true });
  });
});

describe('numbers', () => {
  it('converts arbitrarily large integers between bases', () => {
    expect(parseInBase('0xFF', 16)).toBe(255n);
    expect(toBase(255n, 2)).toBe('11111111');
    expect(parseInBase('-1010', 2)).toBe(-10n);
    expect(parseInBase('zz', 36)).toBe(1295n);
    expect(parseInBase('12', 2)).toBeNull();
    expect(toBase(parseInBase('ffffffffffffffffffffffff', 16) ?? 0n, 10)).toBe('79228162514264337593543950335');
  });

  it('converts data sizes exactly', () => {
    const result = convertDataSize('1', 'GiB');

    expect(result?.MiB).toBe('1024');
    expect(result?.B).toBe('1073741824');
    expect(result?.GB).toBe('1.073741824');
    expect(convertDataSize('1.5', 'KB')?.B).toBe('1500');
    expect(convertDataSize('1', 'B')?.bit).toBe('8');
    expect(convertDataSize('abc', 'B')).toBeNull();
  });
});

describe('network', () => {
  it('calculates IPv4 subnets', () => {
    expect(cidr('192.168.10.37/22')).toMatchObject({
      network: '192.168.8.0',
      broadcast: '192.168.11.255',
      mask: '255.255.252.0',
      wildcard: '0.0.3.255',
      firstHost: '192.168.8.1',
      lastHost: '192.168.11.254',
      total: 1024n,
      usable: 1022n,
    });
    expect(cidr('10.0.0.0/31')).toMatchObject({ firstHost: '10.0.0.0', lastHost: '10.0.0.1', usable: 2n });
    expect(cidr('10.1.2.3')).toMatchObject({ prefix: 32, total: 1n });
  });

  it('calculates and compresses IPv6 prefixes', () => {
    expect(cidr('2001:db8:0:0:0:0:0:1/32')).toMatchObject({ network: '2001:db8::', total: 2n ** 96n });
    expect(parseIpv6('::1')).toBe(1n);
    expect(formatIpv6(parseIpv6('2001:0db8:0000:0000:0000:ff00:0042:8329') ?? 0n)).toBe('2001:db8::ff00:42:8329');
  });

  it('rejects invalid addresses and prefixes', () => {
    expect(cidr('300.1.1.1/8')).toBeNull();
    expect(cidr('10.0.0.0/33')).toBeNull();
    expect(cidr('1::2::3')).toBeNull();
  });

  it('converts chmod permissions', () => {
    const p = {
      owner: [true, true, true],
      group: [true, false, true],
      other: [true, false, false],
      setuid: false,
      setgid: false,
      sticky: true,
    } as const;
    const mutable = { ...p, owner: [...p.owner], group: [...p.group], other: [...p.other] } as unknown as Permissions;

    expect(permissionsToOctal(mutable)).toBe('1754');
    expect(permissionsToSymbolic(mutable)).toBe('rwxr-xr-T');
  });
});

describe('ids', () => {
  it('generates ULIDs that sort by time', () => {
    const a = ulid(1_700_000_000_000);
    const b = ulid(1_700_000_001_000);

    expect(a).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(a.slice(0, 10) < b.slice(0, 10)).toBe(true);
  });

  it('generates NanoIDs from the alphabet and KSUIDs of fixed length', () => {
    expect(nanoId(30, 'ab')).toMatch(/^[ab]{30}$/);
    expect(() => nanoId(5, 'a')).toThrow();
    expect(ksuid()).toMatch(/^[0-9A-Za-z]{27}$/);
  });
});

describe('diff', () => {
  const off = { ignoreWhitespace: false, ignoreCase: false };

  it('finds added and removed lines with line numbers', () => {
    const result = diffLines('a\nb\nc', 'a\nc\nd', off);

    expect(result.ok && result.lines.map((l) => `${l.type[0] ?? ''}:${l.text}`)).toEqual(['e:a', 'r:b', 'e:c', 'a:d']);
    expect(result.ok && [result.added, result.removed]).toEqual([1, 1]);
    expect(result.ok && result.lines[3]).toMatchObject({ right: 3, left: undefined });
  });

  it('honors ignore options and reports identical texts', () => {
    const result = diffLines('Hello  world', 'hello world', { ignoreWhitespace: true, ignoreCase: true });

    expect(result.ok && result.added + result.removed).toBe(0);
  });

  it('refuses inputs that would need too much memory', () => {
    const big = Array.from({ length: 3000 }, (_v, i) => `a${String(i)}`).join('\n');
    const other = Array.from({ length: 3000 }, (_v, i) => `b${String(i)}`).join('\n');

    expect(diffLines(big, other, off)).toEqual({ ok: false, error: 'tooLarge' });
  });

  it('renders a unified patch with context', () => {
    const result = diffLines('1\n2\n3\n4\n5\n6\n7\n8\n9', '1\n2\n3\n4\nX\n6\n7\n8\n9', off);

    expect(result.ok && toUnifiedDiff(result.lines, 1)).toBe(' 4\n-5\n+X\n 6\n…');
  });
});

describe('totp', () => {
  const ascii = (text: string) => new TextEncoder().encode(text);

  it('matches the RFC 6238 test vectors', async () => {
    const sha1 = ascii('12345678901234567890');
    const sha256 = ascii('12345678901234567890123456789012');

    expect(await totp(sha1, 59_000, 30, 8, 'SHA-1')).toBe('94287082');
    expect(await totp(sha256, 59_000, 30, 8, 'SHA-256')).toBe('46119246');
    expect(await totp(sha1, 1_111_111_109_000, 30, 8, 'SHA-1')).toBe('07081804');
  });

  it('round-trips base32 and builds an otpauth URI', () => {
    const bytes = ascii('Hello!');

    expect(base32Encode(bytes)).toBe('JBSWY3DPEE');
    expect(Array.from(base32Decode('jbsw y3dp ee======') ?? [])).toEqual(Array.from(bytes));
    expect(base32Decode('not base32!')).toBeNull();
    expect(
      otpauthUri({ secret: 'jbsw y3dp', issuer: 'Acme', account: 'a@b.c', algorithm: 'SHA-1', digits: 6, period: 30 }),
    ).toBe('otpauth://totp/Acme%3Aa%40b.c?secret=JBSWY3DP&issuer=Acme&algorithm=SHA1&digits=6&period=30');
  });
});

describe('curl converter', () => {
  const command = `curl -X POST 'https://api.example.com/v1/users?x=1' \\
    -H 'Content-Type: application/json' -H "Authorization: Bearer abc" \\
    -d '{"name":"Ada O'\\''Neil"}'`;

  it('splits shell words with quotes and continuations', () => {
    expect(shellSplit(`curl -H "a: b c" 'it'\\''s' x\\ y`)).toEqual(['curl', '-H', 'a: b c', "it's", 'x y']);
    expect(shellSplit("curl 'open")).toBeNull();
  });

  it('parses method, headers, body, auth and defaults', () => {
    const parsed = parseCurl(command);

    expect(parsed.ok && parsed.request).toMatchObject({
      url: 'https://api.example.com/v1/users?x=1',
      method: 'POST',
      body: `{"name":"Ada O'Neil"}`,
      headers: [
        ['Content-Type', 'application/json'],
        ['Authorization', 'Bearer abc'],
      ],
    });
    expect(parseCurl('curl -u me:secret https://a.dev')).toMatchObject({
      ok: true,
      request: { user: 'me:secret', method: 'GET' },
    });
    expect(parseCurl('curl -d a=1 https://a.dev')).toMatchObject({ ok: true, request: { method: 'POST' } });
    expect(parseCurl('curl -G -d q=1 https://a.dev')).toMatchObject({
      ok: true,
      request: { url: 'https://a.dev?q=1', method: 'GET' },
    });
    expect(parseCurl('curl --json \'{"a":1}\' https://a.dev')).toMatchObject({ ok: true, request: { method: 'POST' } });
    expect(parseCurl('curl -sSL --max-time 5 https://a.dev')).toMatchObject({
      ok: true,
      request: { url: 'https://a.dev' },
    });
  });

  it('rejects other input', () => {
    expect(parseCurl('')).toEqual({ ok: false, error: 'empty' });
    expect(parseCurl('wget https://a.dev')).toEqual({ ok: false, error: 'notCurl' });
    expect(parseCurl('curl -X POST')).toEqual({ ok: false, error: 'noUrl' });
    expect(parseCurl("curl 'oops")).toEqual({ ok: false, error: 'unterminated' });
  });

  it('renders every target', () => {
    const parsed = parseCurl(command);
    const request = parsed.ok ? parsed.request : undefined;

    expect(request && renderCurl(request, 'fetch')).toContain('body: \'{"name":"Ada O\\\'Neil"}\'');
    expect(request && renderCurl(request, 'axios')).toContain("method: 'post'");
    expect(request && renderCurl(request, 'python')).toContain("requests.request(\n    'POST'");
    expect(request && renderCurl(request, 'php')).toContain(
      "Http::withHeaders([\n    'Content-Type' => 'application/json'",
    );
    expect(request && renderCurl(request, 'go')).toContain(
      'http.NewRequest("POST", "https://api.example.com/v1/users?x=1", strings.NewReader(',
    );
  });
});

describe('CSP analyzer', () => {
  it('flags unsafe sources and missing hardening directives', () => {
    const analysis = analyzeCsp(
      "Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https:",
    );
    const codes = analysis?.findings.map((finding) => finding.code);

    expect(codes).toEqual(
      expect.arrayContaining(['unsafe_inline', 'wildcard_source', 'object_src', 'no_base_uri', 'no_frame_ancestors']),
    );
    expect(analysis?.directives[1]).toEqual(['script-src', ["'self'", "'unsafe-inline'", 'https:']]);
  });

  it('accepts a hardened policy and ignores unsafe-inline when a nonce is present', () => {
    const hardened = analyzeCsp(
      "default-src 'self'; script-src 'nonce-abc' 'unsafe-inline' 'strict-dynamic'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; report-to csp",
    );

    expect(hardened?.findings.map((finding) => finding.code)).toEqual(['solid', 'strict_dynamic']);
    expect(analyzeCsp('  ')).toBeNull();
  });
});

describe('HTTP status reference', () => {
  it('searches by code, class, name and meaning', () => {
    expect(searchStatuses('404', Locale.En).map((entry) => entry.code)).toEqual([404]);
    expect(searchStatuses('5xx', Locale.En).every((entry) => entry.code >= 500)).toBe(true);
    expect(searchStatuses('teapot', Locale.En)[0]?.code).toBe(418);
    expect(searchStatuses('redirecionamento', Locale.Pt).length).toBeGreaterThan(2);
    expect(searchStatuses('', Locale.En)).toBe(httpStatuses);
  });
});
