import {
  bitLength,
  concatBytes,
  decodeOid,
  DerError,
  encodeOid,
  encodeTlv,
  integerToBigInt,
  MAX_DEPTH,
  parseDer,
  Tag,
} from './der';

const bytes = (...values: number[]) => Uint8Array.from(values);

describe('parseDer', () => {
  it('reads a nested structure with short and long lengths', () => {
    const long = new Uint8Array(200).fill(7);
    const encoded = encodeTlv(0x30, concatBytes(encodeTlv(0x02, bytes(5)), encodeTlv(0x04, long)));
    const root = parseDer(encoded);

    expect(root.constructed).toBe(true);
    expect(root.children).toHaveLength(2);
    expect(root.children[1]?.content).toHaveLength(200);
    expect(root.raw).toEqual(encoded);
  });

  it('rejects truncated input, trailing bytes and indefinite lengths', () => {
    expect(() => parseDer(bytes(0x30, 0x05, 0x02))).toThrow(DerError);
    expect(() => parseDer(bytes(0x02, 0x01, 0x01, 0x00))).toThrow(expect.objectContaining({ code: 'trailing' }));
    expect(() => parseDer(bytes(0x30, 0x80, 0x00, 0x00))).toThrow(expect.objectContaining({ code: 'indefinite' }));
  });

  it('rejects non-minimal and oversized lengths', () => {
    expect(() => parseDer(bytes(0x04, 0x81, 0x01, 0x00))).toThrow(expect.objectContaining({ code: 'badLength' }));
    expect(() => parseDer(bytes(0x04, 0x82, 0x00, 0x90))).toThrow(expect.objectContaining({ code: 'badLength' }));
    expect(() => parseDer(bytes(0x04, 0x85, 1, 0, 0, 0, 0))).toThrow(expect.objectContaining({ code: 'badLength' }));
    // A length that claims more data than the buffer holds must not read past the end.
    expect(() => parseDer(bytes(0x04, 0x84, 0xff, 0xff, 0xff, 0xff))).toThrow(
      expect.objectContaining({ code: 'truncated' }),
    );
  });

  it('limits nesting depth', () => {
    let nested = encodeTlv(0x05, bytes());

    for (let i = 0; i < MAX_DEPTH + 2; i++) {
      nested = encodeTlv(0x30, nested);
    }

    expect(() => parseDer(nested)).toThrow(expect.objectContaining({ code: 'tooDeep' }));
  });

  it('limits the number of nodes', () => {
    const items = concatBytes(...Array.from({ length: 20_001 }, () => encodeTlv(0x05, bytes())));

    expect(() => parseDer(encodeTlv(0x30, items))).toThrow(expect.objectContaining({ code: 'tooLarge' }));
  });
});

describe('primitives', () => {
  it('round-trips object identifiers', () => {
    for (const oid of ['1.2.840.113549.1.1.11', '2.5.4.3', '2.16.76.1.3.3', '1.3.6.1.4.1.11129.2.4.2']) {
      const node = parseDer(encodeOid(oid));

      expect(node.tag).toBe(Tag.Oid);
      expect(decodeOid(node.content)).toBe(oid);
    }
  });

  it('measures integers', () => {
    expect(bitLength(bytes(0x00, 0xff, 0xff))).toBe(16);
    expect(bitLength(bytes(0x01, 0x00))).toBe(9);
    expect(integerToBigInt(bytes(0xff))).toBe(-1n);
    expect(integerToBigInt(bytes(0x00, 0xff))).toBe(255n);
  });
});
