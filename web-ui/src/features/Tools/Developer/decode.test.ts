import { DecompressionStream as NodeDecompressionStream } from 'node:stream/web';
import { gzipSync, deflateSync } from 'node:zlib';

import { decodeLayers, hexDump } from './decode';

const b64 = (text: string | Uint8Array) => Buffer.from(text).toString('base64');

// jsdom does not ship DecompressionStream; browsers and Node do.
beforeAll(() => {
  vi.stubGlobal('DecompressionStream', NodeDecompressionStream);
});

describe('decodeLayers', () => {
  it('peels Base64 → gzip → JSON', async () => {
    const result = await decodeLayers(b64(gzipSync(JSON.stringify({ user: 'ana', roles: ['dev'] }))));

    expect(result.layers.map((layer) => layer.kind)).toEqual(['base64', 'gzip', 'json']);
    expect(JSON.parse(result.final)).toEqual({ user: 'ana', roles: ['dev'] });
    expect(result.binary).toBe(false);
  });

  it('handles URL-encoded Base64 and zlib deflate', async () => {
    const percentEncoded = b64(deflateSync('hello zlib world')).replace(
      /./g,
      (char) => `%${char.charCodeAt(0).toString(16)}`,
    );
    const result = await decodeLayers(percentEncoded);

    expect(result.layers.map((layer) => layer.kind)).toEqual(['url', 'base64', 'deflate']);
    expect(result.final).toBe('hello zlib world');
  });

  it('decodes hex, JSON strings and JWTs', async () => {
    expect((await decodeLayers('68656c6c6f20776f726c64')).final).toBe('hello world');
    expect((await decodeLayers(JSON.stringify(b64('{"a":1}')))).layers.map((layer) => layer.kind)).toEqual([
      'jsonString',
      'base64',
      'json',
    ]);

    const jwt = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from('{"sub":"42"}').toString('base64url')}.`;
    const decoded = await decodeLayers(b64(`eyJ${jwt.slice(3)}`));

    expect(decoded.layers.at(-1)?.kind).toBe('jwt');
    expect(decoded.final).toContain('"sub": "42"');
  });

  it('stops at plain text and shows binary data as hex', async () => {
    expect((await decodeLayers('just words')).layers).toEqual([]);
    expect((await decodeLayers('helloworld')).layers).toEqual([]);

    const binary = await decodeLayers(b64(Uint8Array.from([0, 1, 2, 3, 250, 251, 252, 253, 254, 255])));

    expect(binary.binary).toBe(true);
    expect(binary.final).toBe('00 01 02 03 fa fb fc fd fe ff');
  });

  it('formats long hex dumps', () => {
    expect(hexDump(new Uint8Array(20), 16)).toBe('00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00\n… (20 bytes)');
  });
});
