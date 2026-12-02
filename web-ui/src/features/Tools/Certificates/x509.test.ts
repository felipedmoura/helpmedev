import { analyzeChain, matchesHostname } from './chain';
import { describeMaterial, groupByKey } from './keys';
import { bytesToBlocks, parsePem, toHex, toPem } from './pem';
import {
  assessCertificate,
  fingerprint,
  parseCertificate,
  parseCsr,
  validityAt,
  verifyCertificateSignature,
  verifyCsrSignature,
  X509Error,
  type CertificateInfo,
} from './x509';
import { csrEc, csrRsa, intermediate, leafEc, leafRsa, root } from './samples';

function certificate(pem: string): CertificateInfo {
  const result = parsePem(pem);

  if (!result.ok || !result.blocks[0]) {
    throw new Error('fixture is not PEM');
  }

  return parseCertificate(result.blocks[0].der);
}

const NOW = new Date('2027-01-15T00:00:00Z');

describe('parseCertificate', () => {
  const leaf = certificate(leafEc);

  it('reads names, serial and validity', () => {
    expect(leaf.version).toBe(3);
    expect(leaf.subject.text).toBe('C=BR, O=Example Ltda, CN=www.example.test');
    expect(leaf.issuer.text).toBe('C=BR, O=Example Root, CN=Example Issuing CA');
    expect(leaf.serialHex.startsWith('56:79:82:41')).toBe(true);
    expect(leaf.notBefore.toISOString()).toBe('2026-12-02T01:19:08.000Z');
    expect(leaf.notAfter.toISOString()).toBe('2027-03-02T01:19:08.000Z');
  });

  it('reads the key and the signature algorithm', () => {
    expect(leaf.publicKey).toMatchObject({ algorithm: 'EC', curve: 'P-256', bits: 256 });
    expect(leaf.signatureAlgorithm).toMatchObject({ name: 'ecdsa-with-SHA256', scheme: 'ecdsa', hash: 'SHA-256' });
    expect(certificate(leafRsa).publicKey).toMatchObject({ algorithm: 'RSA', bits: 2048, exponent: '65537' });
  });

  it('reads the subject alternative names, including IPv6 and ICP-Brasil otherName', () => {
    expect(leaf.subjectAltNames).toEqual([
      { type: 'dns', value: 'www.example.test' },
      { type: 'dns', value: '*.example.test' },
      { type: 'ip', value: '192.0.2.10' },
      { type: 'ip', value: '2001:db8::1' },
      { type: 'email', value: 'ops@example.test' },
      { type: 'uri', value: 'https://example.test/' },
      { type: 'otherName', oid: '2.16.76.1.3.3', value: '12345678000199' },
    ]);
  });

  it('reads the remaining extensions', () => {
    expect(leaf.keyUsage).toEqual(['digitalSignature', 'keyEncipherment']);
    expect(leaf.extendedKeyUsage).toEqual(['1.3.6.1.5.5.7.3.1', '1.3.6.1.5.5.7.3.2']);
    expect(leaf.basicConstraints).toEqual({ ca: false, pathLength: null });
    expect(leaf.access).toEqual([
      { method: 'ocsp', uri: 'http://ocsp.example.test' },
      { method: 'caIssuers', uri: 'http://ca.example.test/int.crt' },
    ]);
    expect(leaf.crlUrls).toEqual(['http://crl.example.test/int.crl']);
    expect(leaf.policies.map((policy) => policy.oid)).toEqual(['2.23.140.1.2.2', '1.2.3.4']);
    expect(leaf.subjectKeyId).toBe('0F:DC:82:DC:3D:E0:39:C7:AE:EE:63:BD:0B:6B:F7:DA:1D:60:75:3D');
    expect(leaf.authorityKeyId).toBe(certificate(intermediate).subjectKeyId);
  });

  it('reads CA certificates', () => {
    expect(certificate(intermediate).basicConstraints).toEqual({ ca: true, pathLength: 1 });
    expect(certificate(root)).toMatchObject({ selfIssued: true, basicConstraints: { ca: true } });
  });

  it('matches the fingerprint printed by OpenSSL', async () => {
    expect(await fingerprint(leaf.der, 'SHA-256')).toBe(
      'DC:F1:C8:BC:59:93:F3:BF:7F:F8:7C:FF:93:91:2B:ED:9D:D5:15:50:E1:61:BC:AE:9D:CD:9D:4C:5D:11:FA:8C',
    );
  });

  it('rejects garbage and structures that are not certificates', () => {
    expect(() => parseCertificate(Uint8Array.of(1, 2, 3))).toThrow(X509Error);
    expect(() => parseCertificate(parseDerOf(csrEc))).toThrow(X509Error);

    const truncated = leaf.der.subarray(0, leaf.der.length - 10);

    expect(() => parseCertificate(truncated)).toThrow(expect.objectContaining({ code: 'malformed' }));
  });

  it('survives random corruption without throwing anything but X509Error', () => {
    for (let i = 0; i < 200; i++) {
      const copy = new Uint8Array(leaf.der);

      copy[(i * 37) % copy.length] = (i * 91) % 256;

      try {
        parseCertificate(copy);
      } catch (error) {
        expect(error).toBeInstanceOf(X509Error);
      }
    }
  });
});

function parseDerOf(pem: string): Uint8Array {
  const result = parsePem(pem);

  return result.ok ? (result.blocks[0]?.der ?? new Uint8Array()) : new Uint8Array();
}

describe('validity and findings', () => {
  const leaf = certificate(leafEc);

  it('computes the state at a given instant', () => {
    expect(validityAt(leaf.notBefore, leaf.notAfter, NOW)).toMatchObject({
      state: 'valid',
      days: 46,
      lifetimeDays: 90,
    });
    expect(validityAt(leaf.notBefore, leaf.notAfter, new Date('2027-04-01T00:00:00Z'))).toMatchObject({
      state: 'expired',
      days: 29,
    });
    expect(validityAt(leaf.notBefore, leaf.notAfter, new Date('2026-11-01T00:00:00Z'))).toMatchObject({
      state: 'notYetValid',
    });
  });

  it('flags an expiring and an expired certificate', () => {
    expect(assessCertificate(leaf, NOW)).toEqual([]);
    expect(assessCertificate(leaf, new Date('2027-02-15T00:00:00Z')).map((finding) => finding.id)).toEqual([
      'expiresSoon',
    ]);
    expect(assessCertificate(leaf, new Date('2027-06-01T00:00:00Z')).map((finding) => finding.id)).toEqual(['expired']);
  });

  it('describes CA certificates', () => {
    expect(assessCertificate(certificate(intermediate), NOW).map((finding) => finding.id)).toContain('caCertificate');
  });
});

describe('signatures', () => {
  it('verifies ECDSA and RSA signatures against the issuer key', async () => {
    expect(await verifyCertificateSignature(certificate(leafEc), certificate(intermediate).publicKey)).toBe('valid');
    expect(await verifyCertificateSignature(certificate(intermediate), certificate(root).publicKey)).toBe('valid');
    expect(await verifyCertificateSignature(certificate(root), certificate(root).publicKey)).toBe('valid');
  });

  it('rejects a signature made by another key', async () => {
    expect(await verifyCertificateSignature(certificate(leafEc), certificate(root).publicKey)).toBe('invalid');
    expect(await verifyCertificateSignature(certificate(leafRsa), certificate(intermediate).publicKey)).toBe('invalid');
  });

  it('detects a tampered certificate', async () => {
    const leaf = certificate(leafEc);
    const tampered = new Uint8Array(leaf.der);
    const at = tampered.indexOf(0x77, 60);

    tampered[at] = 0x78;

    expect(await verifyCertificateSignature(parseCertificate(tampered), certificate(intermediate).publicKey)).toBe(
      'invalid',
    );
  });

  it('verifies the self-signature of a request', async () => {
    for (const pem of [csrRsa, csrEc]) {
      const csr = parseCsr(parseDerOf(pem));

      expect(await verifyCsrSignature(csr)).toBe('valid');
    }
  });
});

describe('parseCsr', () => {
  it('reads the subject, key and requested extensions', () => {
    const csr = parseCsr(parseDerOf(csrRsa));

    expect(csr.subject.text).toBe('C=BR, O=Example Ltda, CN=www.example.test');
    expect(csr.publicKey).toMatchObject({ algorithm: 'RSA', bits: 2048 });
    expect(csr.signatureAlgorithm.name).toBe('sha256WithRSAEncryption');
    expect(csr.subjectAltNames.map((name) => name.value)).toEqual([
      'www.example.test',
      '*.example.test',
      '192.0.2.10',
      'ops@example.test',
    ]);
    expect(csr.keyUsage).toEqual(['digitalSignature', 'keyEncipherment']);
    expect(csr.basicConstraints).toEqual({ ca: false, pathLength: null });
  });

  it('does not accept a certificate', () => {
    expect(() => parseCsr(parseDerOf(leafEc))).toThrow(expect.objectContaining({ code: 'notCsr' }));
  });
});

describe('analyzeChain', () => {
  const all = [certificate(leafEc), certificate(intermediate), certificate(root)];

  it('accepts a complete chain in order', async () => {
    const report = await analyzeChain(all, { now: NOW, hostname: 'www.example.test' });

    expect(report.complete).toBe(true);
    expect(report.issues).toEqual([]);
    expect(report.links.map((link) => link.issuerIndex)).toEqual([1, 2, 2]);
  });

  it('reports a missing root as informational only when the rest is fine', async () => {
    const report = await analyzeChain(all.slice(0, 2), { now: NOW });

    expect(report.complete).toBe(false);
    expect(report.issues).toEqual([{ id: 'incomplete', severity: 'warn', index: 1 }]);
  });

  it('reports a leaf alone as informational', async () => {
    expect((await analyzeChain(all.slice(0, 1), { now: NOW })).issues).toEqual([
      { id: 'incomplete', severity: 'info', index: 0 },
    ]);
  });

  it('finds issuers out of order', async () => {
    const report = await analyzeChain([all[1]!, all[0]!, all[2]!], { now: NOW });

    expect(report.issues.map((issue) => issue.id)).toContain('outOfOrder');
  });

  it('flags a certificate that does not belong to the chain', async () => {
    const report = await analyzeChain([all[0]!, all[1]!, certificate(leafRsa)], { now: NOW });

    expect(report.issues.map((issue) => issue.id)).toContain('unrelated');
  });

  it('flags expiry, duplicates and hostname mismatches', async () => {
    const later = await analyzeChain([...all, all[2]!], {
      now: new Date('2027-06-01T00:00:00Z'),
      hostname: 'other.test',
    });
    const ids = later.issues.map((issue) => issue.id);

    expect(ids).toEqual(expect.arrayContaining(['expired', 'duplicate', 'hostnameMismatch']));
  });
});

describe('matchesHostname', () => {
  const leaf = certificate(leafEc);

  it('applies the single-label wildcard rule and ignores the common name', () => {
    expect(matchesHostname(leaf, 'www.example.test')).toBe(true);
    expect(matchesHostname(leaf, 'API.example.test')).toBe(true);
    expect(matchesHostname(leaf, 'a.b.example.test')).toBe(false);
    expect(matchesHostname(leaf, 'example.test')).toBe(false);
    expect(matchesHostname(leaf, '192.0.2.10')).toBe(true);
    expect(matchesHostname(leaf, '2001:db8::1')).toBe(true);
    expect(matchesHostname(leaf, '')).toBe(false);
  });
});

describe('PEM helpers', () => {
  it('parses bundles and rejects broken armor', () => {
    const result = parsePem(`${leafEc}\n${intermediate}`);

    expect(result.ok && result.blocks.map((block) => block.label)).toEqual(['CERTIFICATE', 'CERTIFICATE']);
    expect(parsePem('-----BEGIN CERTIFICATE-----\n!!!\n-----END CERTIFICATE-----')).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(parsePem('hello')).toEqual({ ok: false, reason: 'invalid' });
    expect(parsePem('  ')).toEqual({ ok: false, reason: 'empty' });
  });

  it('flags encrypted keys and round-trips DER', () => {
    const encrypted = parsePem('-----BEGIN ENCRYPTED PRIVATE KEY-----\nMAA=\n-----END ENCRYPTED PRIVATE KEY-----');

    expect(encrypted.ok && encrypted.blocks[0]?.encrypted).toBe(true);

    const der = parseDerOf(leafEc);
    const again = parsePem(toPem('CERTIFICATE', der));

    expect(again.ok && toHex(again.blocks[0]?.der ?? new Uint8Array())).toBe(toHex(der));
    expect(bytesToBlocks(der)).toMatchObject({ ok: true, blocks: [{ label: 'DER' }] });
  });
});

describe('key matching', () => {
  const pemOf = (label: string, der: ArrayBuffer) => toPem(label, new Uint8Array(der));

  it('derives the public key of RSA and EC private keys and groups matching items', async () => {
    const subtle = globalThis.crypto.subtle;
    const rsa = await subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: Uint8Array.of(1, 0, 1), hash: 'SHA-256' },
      true,
      ['sign', 'verify'],
    );
    const ec = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const blocks = async (pair: CryptoKeyPair) => {
      const result = parsePem(
        `${pemOf('PRIVATE KEY', await subtle.exportKey('pkcs8', pair.privateKey))}${pemOf('PUBLIC KEY', await subtle.exportKey('spki', pair.publicKey))}`,
      );

      return result.ok ? result.blocks : [];
    };
    const items = await Promise.all([...(await blocks(rsa)), ...(await blocks(ec))].map(describeMaterial));

    expect(items.map((item) => item.kind)).toEqual(['privateKey', 'publicKey', 'privateKey', 'publicKey']);
    expect(items.every((item) => item.keyFingerprint)).toBe(true);
    expect(groupByKey(items).map((group) => group.members)).toEqual([
      [0, 1],
      [2, 3],
    ]);
    expect(items[0]?.publicKey).toMatchObject({ algorithm: 'RSA', bits: 2048 });
    expect(items[2]?.publicKey).toMatchObject({ algorithm: 'EC', curve: 'P-256' });
  });

  it('classifies certificates and requests by the fingerprint of their key', async () => {
    const parsed = parsePem(`${leafRsa}${csrRsa}${leafEc}`);
    const items = await Promise.all((parsed.ok ? parsed.blocks : []).map(describeMaterial));

    expect(items.map((item) => item.kind)).toEqual(['certificate', 'csr', 'certificate']);
    expect(items[0]?.keyFingerprint).toBe(items[1]?.keyFingerprint);
    expect(items[0]?.keyFingerprint).not.toBe(items[2]?.keyFingerprint);
  });

  it('reports encrypted, unknown and malformed blocks without throwing', async () => {
    const encrypted = parsePem('-----BEGIN ENCRYPTED PRIVATE KEY-----\nMAA=\n-----END ENCRYPTED PRIVATE KEY-----');
    const other = parsePem('-----BEGIN DH PARAMETERS-----\nMAA=\n-----END DH PARAMETERS-----');
    const broken = parsePem('-----BEGIN CERTIFICATE-----\nMAA=\n-----END CERTIFICATE-----');
    const first = (result: ReturnType<typeof parsePem>) =>
      (result.ok && result.blocks[0]) || { label: '', der: new Uint8Array(), encrypted: false };

    expect((await describeMaterial(first(encrypted))).problem).toBe('encrypted');
    expect((await describeMaterial(first(other))).problem).toBe('unknownType');
    expect((await describeMaterial(first(broken))).problem).toBe('malformed');
  });
});
