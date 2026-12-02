import { concatBytes, encodeOid, encodeTlv, encodeUnsignedInteger, integerBytes, parseDer } from './der';
import { Oid } from './oids';
import { toPem } from './pem';

/** Generates keys, CSRs and self-signed certificates with WebCrypto. Nothing here talks to a network. */

export type KeyKind = 'ec-p256' | 'ec-p384' | 'rsa-2048' | 'rsa-3072';
export type Artifact = 'csr' | 'selfSigned';

export interface GenerateOptions {
  commonName: string;
  /** DNS names, IP addresses and e-mail addresses, one per entry. */
  names: readonly string[];
  organization?: string;
  /** ISO 3166 alpha-2. */
  country?: string;
  key: KeyKind;
  artifact: Artifact;
  /** Self-signed only. */
  days?: number;
  now?: Date;
}

export interface Generated {
  /** CSR or certificate, PEM. */
  pem: string;
  /** PKCS#8 private key, PEM. The only copy: it is not stored anywhere. */
  privateKeyPem: string;
}

export type GenerateFailure = 'invalidName' | 'invalidCountry' | 'invalidDays' | 'unsupported';

export class GenerateError extends Error {
  constructor(readonly code: GenerateFailure) {
    super(code);
    this.name = 'GenerateError';
  }
}

export const MAX_NAMES = 50;
export const MAX_DAYS = 825;

const SEQUENCE = 0x30;
const SET = 0x31;
const seq = (...parts: Uint8Array[]) => encodeTlv(SEQUENCE, concatBytes(...parts));
const octets = (bytes: Uint8Array) => encodeTlv(0x04, bytes);
const utf8 = (text: string) => encodeTlv(0x0c, new TextEncoder().encode(text));
const bitString = (bytes: Uint8Array, unused = 0) => encodeTlv(0x03, concatBytes(Uint8Array.of(unused), bytes));

const HOST = /^(?=.{1,253}$)(\*\.)?([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const EMAIL = /^[^\s@]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,63}$/;

type Name = { kind: 'dns' | 'email'; value: string } | { kind: 'ip'; bytes: Uint8Array };

function ipv4Bytes(text: string): Uint8Array | null {
  const parts = text.split('.');

  if (parts.length !== 4 || !parts.every((part) => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255)) {
    return null;
  }

  return Uint8Array.from(parts.map(Number));
}

function ipv6Bytes(text: string): Uint8Array | null {
  if (!/^[0-9a-f:]+$/i.test(text) || (text.match(/::/g) ?? []).length > 1) {
    return null;
  }

  const [head = '', tail] = text.split('::');
  const left = head === '' ? [] : head.split(':');
  const right = tail === undefined || tail === '' ? [] : tail.split(':');
  const missing = 8 - left.length - right.length;

  if ((tail === undefined && missing !== 0) || (tail !== undefined && missing < 1)) {
    return null;
  }

  const groups = [...left, ...Array<string>(tail === undefined ? 0 : missing).fill('0'), ...right];

  if (groups.length !== 8 || !groups.every((group) => /^[0-9a-f]{1,4}$/i.test(group))) {
    return null;
  }

  return Uint8Array.from(
    groups.flatMap((group) => [Number.parseInt(group, 16) >> 8, Number.parseInt(group, 16) & 255]),
  );
}

export function parseName(raw: string): Name | null {
  const value = raw.trim().toLowerCase();
  const ip = ipv4Bytes(value) ?? ipv6Bytes(value);

  if (ip) {
    return { kind: 'ip', bytes: ip };
  }

  if (HOST.test(value)) {
    return { kind: 'dns', value };
  }

  return EMAIL.test(value) ? { kind: 'email', value } : null;
}

function generalName(name: Name): Uint8Array {
  const ascii = (value: string) => new TextEncoder().encode(value);

  switch (name.kind) {
    case 'dns':
      return encodeTlv(0x82, ascii(name.value));
    case 'email':
      return encodeTlv(0x81, ascii(name.value));
    case 'ip':
      return encodeTlv(0x87, name.bytes);
  }
}

function distinguishedName(options: GenerateOptions): Uint8Array {
  const attribute = (oid: string, value: Uint8Array) => encodeTlv(SET, seq(encodeOid(oid), value));
  const parts: Uint8Array[] = [];

  if (options.country) {
    parts.push(attribute('2.5.4.6', encodeTlv(0x13, new TextEncoder().encode(options.country))));
  }

  if (options.organization?.trim()) {
    parts.push(attribute('2.5.4.10', utf8(options.organization.trim())));
  }

  parts.push(attribute(Oid.commonName, utf8(options.commonName.trim())));

  return seq(...parts);
}

function extension(oid: string, value: Uint8Array, critical = false): Uint8Array {
  return seq(encodeOid(oid), ...(critical ? [Uint8Array.of(0x01, 0x01, 0xff)] : []), octets(value));
}

function extensions(rsa: boolean, names: readonly Name[]): Uint8Array[] {
  const usage = rsa ? Uint8Array.of(0xa0) : Uint8Array.of(0x80);

  return [
    extension(Oid.basicConstraints, seq(), true),
    extension(Oid.keyUsage, bitString(usage, rsa ? 5 : 7), true),
    extension(Oid.extKeyUsage, seq(encodeOid(Oid.serverAuth), encodeOid('1.3.6.1.5.5.7.3.2'))),
    extension(Oid.subjectAltName, seq(...names.map(generalName))),
  ];
}

function derSignatureFromRaw(raw: Uint8Array): Uint8Array {
  const half = raw.length / 2;

  return seq(encodeUnsignedInteger(raw.subarray(0, half)), encodeUnsignedInteger(raw.subarray(half)));
}

function utcTime(date: Date): Uint8Array {
  const two = (value: number) => String(value).padStart(2, '0');
  const text = `${two(date.getUTCFullYear() % 100)}${two(date.getUTCMonth() + 1)}${two(date.getUTCDate())}${two(date.getUTCHours())}${two(date.getUTCMinutes())}${two(date.getUTCSeconds())}Z`;

  return encodeTlv(0x17, new TextEncoder().encode(text));
}

const keyParams: Record<
  KeyKind,
  {
    generate: RsaHashedKeyGenParams | EcKeyGenParams;
    sign: AlgorithmIdentifier | EcdsaParams;
    sigAlg: Uint8Array;
    rsa: boolean;
  }
> = {
  'ec-p256': {
    generate: { name: 'ECDSA', namedCurve: 'P-256' },
    sign: { name: 'ECDSA', hash: 'SHA-256' },
    sigAlg: seq(encodeOid('1.2.840.10045.4.3.2')),
    rsa: false,
  },
  'ec-p384': {
    generate: { name: 'ECDSA', namedCurve: 'P-384' },
    sign: { name: 'ECDSA', hash: 'SHA-384' },
    sigAlg: seq(encodeOid('1.2.840.10045.4.3.3')),
    rsa: false,
  },
  'rsa-2048': {
    generate: {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: Uint8Array.of(1, 0, 1),
      hash: 'SHA-256',
    },
    sign: 'RSASSA-PKCS1-v1_5',
    sigAlg: seq(encodeOid('1.2.840.113549.1.1.11'), Uint8Array.of(5, 0)),
    rsa: true,
  },
  'rsa-3072': {
    generate: {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 3072,
      publicExponent: Uint8Array.of(1, 0, 1),
      hash: 'SHA-256',
    },
    sign: 'RSASSA-PKCS1-v1_5',
    sigAlg: seq(encodeOid('1.2.840.113549.1.1.11'), Uint8Array.of(5, 0)),
    rsa: true,
  },
};

export function validateOptions(options: GenerateOptions): Name[] {
  const common = options.commonName.trim();

  if (common === '' || common.length > 64 || common.split('').some((char) => char.charCodeAt(0) < 32)) {
    throw new GenerateError('invalidName');
  }

  if (options.country && !/^[A-Z]{2}$/.test(options.country)) {
    throw new GenerateError('invalidCountry');
  }

  if (
    options.artifact === 'selfSigned' &&
    (!Number.isInteger(options.days) || (options.days ?? 0) < 1 || (options.days ?? 0) > MAX_DAYS)
  ) {
    throw new GenerateError('invalidDays');
  }

  const raw = options.names.map((entry) => entry.trim()).filter((entry) => entry !== '');
  const names = raw.map(parseName);

  // Browsers ignore the common name, so a certificate without names would be useless for HTTPS: default to the CN.
  const fallback = parseName(common);

  if (names.some((name) => name === null) || raw.length > MAX_NAMES) {
    throw new GenerateError('invalidName');
  }

  const valid = names.filter((name): name is Name => name !== null);

  if (valid.length === 0) {
    if (!fallback) {
      throw new GenerateError('invalidName');
    }

    valid.push(fallback);
  }

  return valid;
}

export async function generate(options: GenerateOptions): Promise<Generated> {
  const names = validateOptions(options);
  const params = keyParams[options.key];
  const subtle = globalThis.crypto.subtle;
  const sign = async (data: Uint8Array, key: CryptoKey): Promise<Uint8Array> => {
    const signature = new Uint8Array(await subtle.sign(params.sign, key, new Uint8Array(data)));

    return bitString(params.rsa ? signature : derSignatureFromRaw(signature));
  };

  try {
    const pair = await subtle.generateKey(params.generate, true, ['sign', 'verify']);
    const spki = new Uint8Array(await subtle.exportKey('spki', pair.publicKey));
    const privateKeyPem = toPem('PRIVATE KEY', new Uint8Array(await subtle.exportKey('pkcs8', pair.privateKey)));
    const name = distinguishedName(options);
    const exts = seq(...extensions(params.rsa, names));

    if (options.artifact === 'csr') {
      const attributes = encodeTlv(0xa0, seq(encodeOid(Oid.extensionRequest), encodeTlv(SET, exts)));
      const info = seq(Uint8Array.of(0x02, 0x01, 0x00), name, spki, attributes);
      const body = seq(info, params.sigAlg, await sign(info, pair.privateKey));

      return { pem: toPem('CERTIFICATE REQUEST', body), privateKeyPem };
    }

    const now = options.now ?? new Date();
    const notBefore = new Date(now.getTime() - 5 * 60_000);
    const notAfter = new Date(now.getTime() + (options.days ?? 1) * 86_400_000);
    const serial = globalThis.crypto.getRandomValues(new Uint8Array(16));

    serial[0] = (serial[0] ?? 1) & 0x7f || 1;

    const tbs = seq(
      encodeTlv(0xa0, Uint8Array.of(0x02, 0x01, 0x02)),
      encodeUnsignedInteger(integerBytes(serial)),
      params.sigAlg,
      name,
      seq(utcTime(notBefore), utcTime(notAfter)),
      name,
      spki,
      encodeTlv(0xa3, exts),
    );

    return { pem: toPem('CERTIFICATE', seq(tbs, params.sigAlg, await sign(tbs, pair.privateKey))), privateKeyPem };
  } catch (error) {
    if (error instanceof GenerateError) {
      throw error;
    }

    throw new GenerateError('unsupported');
  }
}

/** Round-trip check used by tests and the UI: the DER must parse. */
export function isWellFormed(pem: string): boolean {
  try {
    const body = pem.replace(/-----[^-]+-----|\s/g, '');

    parseDer(Uint8Array.from(atob(body), (char) => char.charCodeAt(0)));

    return true;
  } catch {
    return false;
  }
}
