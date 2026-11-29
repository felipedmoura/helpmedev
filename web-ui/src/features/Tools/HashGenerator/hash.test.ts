import { computeHash, encodeDigest, matchingAlgorithms } from '_features/Tools/HashGenerator/hash';
import { md5 } from '_features/Tools/HashGenerator/md5';

const utf8 = (text: string) => new TextEncoder().encode(text);
const hex = (bytes: Uint8Array | null) => (bytes ? encodeDigest(bytes, 'hex') : null);

describe('md5', () => {
  it.each([
    ['', 'd41d8cd98f00b204e9800998ecf8427e'],
    ['a', '0cc175b9c0f1b6a831c399e269772661'],
    ['abc', '900150983cd24fb0d6963f7d28e17f72'],
    ['message digest', 'f96b697d7cb7938d525a2f31aaf161d0'],
    ['abcdefghijklmnopqrstuvwxyz', 'c3fcd3d76192e4007dfb496cca67e13b'],
    ['1234567890'.repeat(8), '57edf4a22be3c955ac49da2e2107b67a'],
  ])('matches the RFC 1321 test suite for %j', (input, digest) => {
    expect(hex(md5(utf8(input)))).toBe(digest);
  });
});

describe('computeHash', () => {
  it('computes SHA digests', async () => {
    expect(hex(await computeHash('SHA-1', utf8('abc')))).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(hex(await computeHash('SHA-256', utf8('abc')))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('computes HMAC (RFC 4231 test case 2) and refuses HMAC-MD5', async () => {
    const data = utf8('what do ya want for nothing?');
    const key = utf8('Jefe');

    expect(hex(await computeHash('SHA-256', data, key))).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    );
    expect(await computeHash('MD5', data, key)).toBeNull();
  });

  it('encodes digests', () => {
    const bytes = Uint8Array.from([0xde, 0xad, 0xbe, 0xef]);

    expect(encodeDigest(bytes, 'hex')).toBe('deadbeef');
    expect(encodeDigest(bytes, 'HEX')).toBe('DEADBEEF');
    expect(encodeDigest(bytes, 'base64')).toBe('3q2+7w==');
  });
});

describe('matchingAlgorithms', () => {
  const sha256 = Uint8Array.from(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'.match(/../g) ?? [],
    (pair) => parseInt(pair, 16),
  );

  it('matches hex in any case, with separators, and Base64', () => {
    const digests = { 'SHA-256': sha256, MD5: null };

    expect(
      matchingAlgorithms(' BA:78:16:bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad ', digests),
    ).toEqual(['SHA-256']);
    expect(matchingAlgorithms(encodeDigest(sha256, 'base64'), digests)).toEqual(['SHA-256']);
  });

  it('does not match anything for empty or different values', () => {
    expect(matchingAlgorithms('', { 'SHA-256': sha256 })).toEqual([]);
    expect(matchingAlgorithms('deadbeef', { 'SHA-256': sha256 })).toEqual([]);
  });
});
