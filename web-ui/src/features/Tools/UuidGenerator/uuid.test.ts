import { generateUuids, MAX_UUIDS, uuidV4, uuidV7 } from '_features/Tools/UuidGenerator/uuid';

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('uuid', () => {
  it('sets the v4 version and variant bits', () => {
    expect(uuidV4(new Uint8Array(16).fill(0xff))).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
    expect(uuidV4()).toMatch(V4);
  });

  it('encodes the timestamp in v7', () => {
    // RFC 9562 appendix A.6 test vector timestamp: 2022-02-22T19:22:22.000Z.
    const uuid = uuidV7(0x017f22e279b0, new Uint8Array(10));

    expect(uuid).toBe('017f22e2-79b0-7000-8000-000000000000');
    expect(uuidV7()).toMatch(V7);
  });

  it('orders v7 by creation time', () => {
    expect(uuidV7(1_000) < uuidV7(2_000)).toBe(true);
  });

  it('generates the requested amount and format', () => {
    const uuids = generateUuids('v4', 3, { uppercase: true, hyphens: false });

    expect(uuids).toHaveLength(3);
    expect(new Set(uuids).size).toBe(3);
    uuids.forEach((uuid) => {
      expect(uuid).toMatch(/^[0-9A-F]{32}$/);
    });
  });

  it('clamps the amount', () => {
    expect(generateUuids('v7', 0, { uppercase: false, hyphens: true })).toHaveLength(1);
    expect(generateUuids('v7', 10_000, { uppercase: false, hyphens: true })).toHaveLength(MAX_UUIDS);
  });
});
