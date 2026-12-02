import { dumpAsn1 } from './asn1';
import { parseDer } from './der';
import { leafEc } from './samples';
import { parsePem } from './pem';

describe('dumpAsn1', () => {
  it('prints names, values and nested structures', () => {
    const result = parsePem(leafEc);
    const der = result.ok ? (result.blocks[0]?.der ?? new Uint8Array()) : new Uint8Array();
    const dump = dumpAsn1(parseDer(der));

    expect(dump.split('\n')[0]).toMatch(/^SEQUENCE/);
    expect(dump).toContain('OBJECT IDENTIFIER ecdsa-with-SHA256 (1.2.840.10045.4.3.2)');
    expect(dump).toContain('UTF8String "www.example.test"');
    expect(dump).toContain('UTCTime 2026-12-02T01:19:08.000Z');
    // Extension values are OCTET STRINGs that wrap a SEQUENCE, so they are expanded.
    expect(dump).toMatch(/OCTET STRING\s+\(\s*\d+ B\)\n\s+SEQUENCE/);
  });

  it('never prints control characters from strings', () => {
    const der = Uint8Array.of(0x0c, 0x04, 0x61, 0x07, 0x1b, 0x62);

    expect(dumpAsn1(parseDer(der))).toBe('UTF8String "ab"  (   4 B)');
  });
});
