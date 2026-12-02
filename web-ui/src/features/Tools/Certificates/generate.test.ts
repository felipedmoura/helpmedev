import { readCertificates, readCsrs } from './decode';
import { generate, GenerateError, parseName, validateOptions, type GenerateOptions } from './generate';
import { parsePem } from './pem';
import { verifyCertificateSignature, verifyCsrSignature } from './x509';
import { analyzeChain, matchesHostname } from './chain';
import { describeMaterial, groupByKey } from './keys';

const base: GenerateOptions = {
  commonName: 'www.example.com',
  names: ['www.example.com', '*.example.com', '192.0.2.10', '2001:db8::1', 'ops@example.com'],
  organization: 'Example Ltda',
  country: 'BR',
  key: 'ec-p256',
  artifact: 'csr',
};

describe('generate', () => {
  it.each(['ec-p256', 'ec-p384', 'rsa-2048'] as const)('builds a CSR (%s) that parses and verifies', async (key) => {
    const { pem, privateKeyPem } = await generate({ ...base, key });
    const read = readCsrs(pem);

    expect(read.error).toBeNull();

    const csr = read.requests[0];

    expect(csr?.subject.text).toBe('C=BR, O=Example Ltda, CN=www.example.com');
    expect(csr?.subjectAltNames.map((name) => name.value)).toEqual([
      'www.example.com',
      '*.example.com',
      '192.0.2.10',
      '2001:db8::1',
      'ops@example.com',
    ]);
    expect(csr?.keyUsage).toEqual(['digitalSignature', ...(key.startsWith('rsa') ? ['keyEncipherment'] : [])]);
    expect(csr && (await verifyCsrSignature(csr))).toBe('valid');
    expect(privateKeyPem).toMatch(/^-----BEGIN PRIVATE KEY-----/);
  });

  it('builds a self-signed certificate that verifies, matches its key and covers its names', async () => {
    const now = new Date('2026-12-02T00:00:00Z');
    const { pem, privateKeyPem } = await generate({ ...base, artifact: 'selfSigned', days: 90, now });
    const read = readCertificates(pem);
    const cert = read.certificates[0];

    expect(read.error).toBeNull();
    expect(cert?.selfIssued).toBe(true);
    expect(cert?.basicConstraints).toEqual({ ca: false, pathLength: null });
    expect(cert && Math.round((cert.notAfter.getTime() - now.getTime()) / 86_400_000)).toBe(90);
    expect(cert && matchesHostname(cert, 'api.example.com')).toBe(true);
    expect(cert && (await verifyCertificateSignature(cert, cert.publicKey))).toBe('valid');

    const report = cert && (await analyzeChain([cert], { now, hostname: 'www.example.com' }));

    expect(report?.issues).toEqual([]);

    const certBlocks = parsePem(pem);
    const keyBlocks = parsePem(privateKeyPem);
    const blocks = [...(certBlocks.ok ? certBlocks.blocks : []), ...(keyBlocks.ok ? keyBlocks.blocks : [])];
    const items = await Promise.all(blocks.map(describeMaterial));

    expect(groupByKey(items)).toHaveLength(1);
  });

  it('falls back to the common name when no names are given', () => {
    expect(validateOptions({ ...base, names: [] })).toHaveLength(1);
  });

  it('rejects bad input', async () => {
    await expect(generate({ ...base, commonName: '' })).rejects.toBeInstanceOf(GenerateError);
    await expect(generate({ ...base, names: ['not a name'] })).rejects.toMatchObject({ code: 'invalidName' });
    await expect(generate({ ...base, country: 'bra' })).rejects.toMatchObject({ code: 'invalidCountry' });
    await expect(generate({ ...base, artifact: 'selfSigned', days: 0 })).rejects.toMatchObject({ code: 'invalidDays' });
    await expect(generate({ ...base, artifact: 'selfSigned', days: 5000 })).rejects.toMatchObject({
      code: 'invalidDays',
    });
  });

  it('classifies names', () => {
    expect(parseName('Example.COM')).toEqual({ kind: 'dns', value: 'example.com' });
    expect(parseName('10.0.0.1')?.kind).toBe('ip');
    expect(parseName('::1')?.kind).toBe('ip');
    expect(parseName('999.1.1.1')).toBeNull();
    expect(parseName('a@b.co')?.kind).toBe('email');
    expect(parseName('localhost')).toBeNull();
  });
});
