import { findTool } from '_features/Tools/registry';
import { HAR_SAMPLE } from '_features/Tools/Developer/har.samples';

import { agentToolDescriptors, localAgentTools } from './catalog';
import { executeAgentTool } from './execute';
import { validateInput } from './validate';

const NAME = /^[a-z][a-z0-9_]{2,63}$/;

describe('agent catalog', () => {
  it('has unique, MCP- and WebMCP-compatible names', () => {
    const names = agentToolDescriptors.map((tool) => tool.name);

    expect(new Set(names).size).toBe(names.length);
    names.forEach((name) => {
      expect(name).toMatch(NAME);
    });
  });

  it('links every tool to a registered web tool', () => {
    agentToolDescriptors.forEach((tool) => {
      if (tool.webToolId) {
        expect(findTool(tool.webToolId), `${tool.name} → ${tool.webToolId}`).toBeDefined();
      } else {
        expect(tool.webPath, `${tool.name} needs a web tool or a page`).toMatch(/^\//);
      }
    });
  });

  it('describes every tool for models', () => {
    agentToolDescriptors.forEach((tool) => {
      expect(tool.description.length, tool.name).toBeGreaterThan(60);
      expect(tool.inputSchema.type).toBe('object');
      expect(tool.inputSchema.additionalProperties).toBe(false);
      expect(tool.examples.length, tool.name).toBeGreaterThan(0);
      (tool.inputSchema.required ?? []).forEach((key) => {
        expect(tool.inputSchema.properties, `${tool.name}.${key}`).toHaveProperty(key);
      });
      Object.values(tool.inputSchema.properties).forEach((property) => {
        expect(property.description, tool.name).toBeTruthy();
      });
    });
  });

  it('marks network tools as open-world with untrusted content', () => {
    agentToolDescriptors
      .filter((tool) => tool.runtime === 'server')
      .forEach((tool) => {
        expect(tool.annotations).toMatchObject({ openWorldHint: true, untrustedContentHint: true });
      });
    localAgentTools.forEach((tool) => {
      expect(tool.annotations.openWorldHint, tool.name).toBe(false);
    });
  });

  it('accepts every documented example', () => {
    agentToolDescriptors.forEach((tool) => {
      tool.examples.forEach((example) => {
        expect(validateInput(tool.inputSchema, example.input), `${tool.name}: ${example.summary}`).toMatchObject({
          ok: true,
        });
      });
    });
  });

  // Agents copy examples verbatim, so each one must be a working call that returns plain JSON.
  it.each(localAgentTools.map((tool) => [tool.name, tool] as const))(
    '%s succeeds on every example',
    async (name, tool) => {
      for (const example of tool.examples) {
        const result = await executeAgentTool(localAgentTools, name, example.input);

        expect(result, example.summary).toMatchObject({ ok: true, tool: name });
        expect(JSON.parse(JSON.stringify(result))).toEqual(result);
      }
    },
  );
});

describe('local agent tools', () => {
  const call = (name: string, input: unknown) => executeAgentTool(localAgentTools, name, input);

  it('formats JSON and reports syntax errors with a position', async () => {
    await expect(call('json_format', { json: '{"b":1,"a":2}', sort_keys: true, minify: true })).resolves.toEqual({
      ok: true,
      tool: 'json_format',
      data: { output: '{"a":2,"b":1}' },
    });

    const failed = await call('json_format', { json: '{"a":1,}' });

    expect(failed).toMatchObject({ ok: false, error: { code: 'unprocessable', details: [{ path: '/json' }] } });
  });

  it('converts YAML to CSV through JSON', async () => {
    const result = await call('data_convert', { input: '- a: 1\n  b: x\n- a: 2\n  b: y', from: 'yaml', to: 'csv' });

    expect(result).toMatchObject({ ok: true, data: { output: expect.stringContaining('a,b') as string } });
  });

  it('validates Brazilian documents and generates valid ones', async () => {
    await expect(
      call('br_document_validate', { kind: 'cpf', values: ['529.982.247-25', '111.111.111-11'] }),
    ).resolves.toMatchObject({
      ok: true,
      data: { valid: 1, invalid: 1, results: [{ valid: true, formatted: '529.982.247-25' }, { valid: false }] },
    });

    const generated = await call('br_document_generate', { kind: 'cnpj_alphanumeric', count: 3 });

    expect(generated.ok).toBe(true);
    const values = generated.ok ? (generated.data.values as string[]) : [];
    const check = await call('br_document_validate', { kind: 'cnpj', values });

    expect(check).toMatchObject({ ok: true, data: { valid: 3 } });
  });

  it('round-trips a Pix code', async () => {
    const built = await call('pix_build', {
      key: 'ana@example.com',
      name: 'Ana Souza',
      city: 'Recife',
      amount: '12,50',
    });
    const code = built.ok ? String(built.data.code) : '';

    await expect(call('pix_decode', { code })).resolves.toMatchObject({
      ok: true,
      data: { crc_valid: true, key: 'ana@example.com', amount: '12.50' },
    });
  });

  it('never leaks originals from the redactor unless asked', async () => {
    const result = await call('redact_sensitive_data', { text: 'mail ana@example.com' });

    expect(result).toMatchObject({ ok: true, data: { text: 'mail [EMAIL_1]', count: 1 } });
    expect(JSON.stringify(result)).not.toContain('ana@example.com');
  });

  it('computes digests and HMACs', async () => {
    await expect(call('hash_text', { text: 'abc' })).resolves.toMatchObject({
      data: { digest: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' },
    });
    await expect(call('hash_text', { text: 'abc', algorithm: 'MD5', hmac_key: 'k' })).resolves.toMatchObject({
      ok: false,
      error: { code: 'unprocessable' },
    });
  });

  it('verifies a JWT signature and refuses to treat a public key as a secret', async () => {
    const enc = (value: unknown) =>
      btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const input = `${enc({ alg: 'HS256' })}.${enc({ sub: '1' })}`;
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode('s3cret'),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(input)));
    const token = `${input}.${btoa(String.fromCharCode(...mac))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')}`;

    await expect(call('jwt_verify', { token, key: 's3cret' })).resolves.toMatchObject({
      ok: true,
      data: { valid: true, algorithm: 'HS256', checked: 'signature' },
    });
    await expect(call('jwt_verify', { token, key: 'wrong' })).resolves.toMatchObject({
      ok: true,
      data: { valid: false },
    });
    await expect(
      call('jwt_verify', { token, key: '-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----' }),
    ).resolves.toMatchObject({ ok: false, error: { code: 'unprocessable' } });
  });

  it('renders Markdown as escaped HTML', async () => {
    await expect(call('markdown_to_html', { markdown: '**hi** <script>x</script>' })).resolves.toMatchObject({
      ok: true,
      data: { html: '<p><strong>hi</strong> &lt;script&gt;x&lt;/script&gt;</p>' },
    });
  });

  it('returns bigint counts as strings', async () => {
    await expect(call('cidr_calculate', { cidr: '2001:db8::/32' })).resolves.toMatchObject({
      ok: true,
      data: { total: '79228162514264337593543950336' },
    });
  });

  it('requires the fields of the chosen operation', async () => {
    await expect(call('br_business_days', { operation: 'add', start: '2026-12-18' })).resolves.toMatchObject({
      ok: false,
      error: { code: 'invalid_input', details: [{ path: '/days' }] },
    });
    await expect(call('br_business_days', { operation: 'add', start: '2026-12-18', days: 1 })).resolves.toMatchObject({
      ok: true,
      data: { date: '2026-12-21' },
    });
  });

  it('rejects unknown tools and unknown properties with recovery hints', async () => {
    await expect(call('nope', {})).resolves.toMatchObject({
      ok: false,
      error: { code: 'unknown_tool', hint: expect.stringContaining('json_format') as string },
    });
    await expect(call('json_format', { json: '{}', indnet: '4' })).resolves.toMatchObject({
      ok: false,
      error: { code: 'invalid_input', details: [{ path: '/indnet' }] },
    });
  });
});

describe('web debugging tools', () => {
  const call = (name: string, input: unknown) => executeAgentTool(localAgentTools, name, input);

  it('summarizes a HAR without exposing headers and sanitizes on request', async () => {
    const withSecret = JSON.parse(HAR_SAMPLE) as {
      log: { entries: { request: { headers: { name: string; value: string }[] } }[] };
    };
    withSecret.log.entries[0]?.request.headers.push({ name: 'Authorization', value: 'Bearer top-secret' });
    const har = JSON.stringify(withSecret);
    const result = await call('har_analyze', { har, status: 'errors', sanitize: true });

    expect(result.ok).toBe(true);
    const data = result.ok ? result.data : {};

    expect(data.matched).toBe((data.errors as unknown[]).length);
    expect(JSON.stringify({ ...data, sanitized_har: undefined })).not.toContain('top-secret');
    expect(String(data.sanitized_har)).not.toContain('top-secret');
    expect(data.replaced).toBeGreaterThan(0);
    await expect(call('har_analyze', { har: '{"log":{}}' })).resolves.toMatchObject({
      ok: false,
      error: { code: 'unprocessable' },
    });
  });

  it('reads seconds, milliseconds and dates', async () => {
    await expect(call('timestamp_convert', { value: '1764417600' })).resolves.toMatchObject({
      ok: true,
      data: { source: 'seconds', iso: '2025-11-29T12:00:00.000Z', milliseconds: '1764417600000' },
    });
    await expect(
      call('timestamp_convert', { value: '2026-11-29T12:00:00Z', time_zone: 'Mars/Base' }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: 'invalid_input', details: [{ path: '/time_zone' }] },
    });
  });

  it('finds status codes by code, class and words', async () => {
    await expect(call('http_status_lookup', { query: '429' })).resolves.toMatchObject({
      ok: true,
      data: { statuses: [{ code: 429, name: 'Too Many Requests', class: '4xx' }] },
    });
    const server = await call('http_status_lookup', { query: '5xx' });

    expect(server.ok && (server.data.statuses as { code: number }[]).every((status) => status.code >= 500)).toBe(true);
  });
});
