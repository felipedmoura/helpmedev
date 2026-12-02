import { formatIpv4, formatIpv6 } from '_features/Tools/Developer/network';

import {
  bitLength,
  bitStringBytes,
  bitStringFlags,
  decodeOid,
  decodeString,
  decodeTime,
  DerError,
  integerBytes,
  integerToBigInt,
  isContext,
  isStringNode,
  isUniversal,
  parseDer,
  parseSequenceOf,
  Tag,
  type Asn1Node,
} from './der';
import { oidName, Oid, shortAttributeName } from './oids';
import { toColonHex, toHex } from './pem';

export type X509ErrorCode = 'malformed' | 'notCertificate' | 'notCsr';

export class X509Error extends Error {
  constructor(readonly code: X509ErrorCode) {
    super(code);
    this.name = 'X509Error';
  }
}

export interface NameAttribute {
  oid: string;
  /** Standard attribute name (commonName) or the dotted OID when unknown. */
  name: string;
  /** Short form (CN, O, C…) or the same as `name`. */
  shortName: string;
  value: string;
}

export interface DistinguishedName {
  attributes: NameAttribute[];
  /** OpenSSL-style one-line form, most general attribute first: "C=BR, O=Example, CN=example.com". */
  text: string;
  /** Exact DER encoding, used to compare names. */
  der: Uint8Array;
}

export type SignatureScheme = 'rsa' | 'rsa-pss' | 'ecdsa' | 'ed25519' | 'ed448' | 'unknown';
export type HashName = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512' | 'SHA-224' | 'MD5' | 'MD2';

export interface SignatureAlgorithm {
  oid: string;
  name: string;
  scheme: SignatureScheme;
  hash: HashName | null;
  /** RSASSA-PSS only. */
  saltLength?: number;
}

export type KeyAlgorithm = 'RSA' | 'EC' | 'Ed25519' | 'Ed448' | 'X25519' | 'DSA' | 'unknown';

export interface PublicKeyInfo {
  algorithm: KeyAlgorithm;
  algorithmOid: string;
  /** Modulus size for RSA, curve size for EC, fixed sizes for Edwards keys. */
  bits: number | null;
  curve: string | null;
  /** RSA public exponent, decimal. */
  exponent: string | null;
  /** DER SubjectPublicKeyInfo. */
  spki: Uint8Array;
}

export interface GeneralName {
  type: 'dns' | 'ip' | 'email' | 'uri' | 'directory' | 'registeredId' | 'otherName' | 'other';
  value: string;
  /** otherName type-id (e.g. ICP-Brasil CNPJ). */
  oid?: string;
}

export interface Extension {
  oid: string;
  name: string;
  critical: boolean;
  value: Uint8Array;
}

export interface BasicConstraints {
  ca: boolean;
  pathLength: number | null;
}

export interface PolicyInfo {
  oid: string;
  name: string | null;
  cps: string[];
}

export interface AccessLocation {
  method: 'ocsp' | 'caIssuers' | 'other';
  uri: string;
}

export interface CertificateInfo {
  /** DER encoding of the whole certificate. */
  der: Uint8Array;
  tbs: Uint8Array;
  version: number;
  serialHex: string;
  signatureAlgorithm: SignatureAlgorithm;
  signature: Uint8Array;
  issuer: DistinguishedName;
  subject: DistinguishedName;
  notBefore: Date;
  notAfter: Date;
  publicKey: PublicKeyInfo;
  extensions: Extension[];
  subjectAltNames: GeneralName[];
  keyUsage: string[];
  extendedKeyUsage: string[];
  basicConstraints: BasicConstraints | null;
  subjectKeyId: string | null;
  authorityKeyId: string | null;
  crlUrls: string[];
  access: AccessLocation[];
  policies: PolicyInfo[];
  sctCount: number;
  /** True when the subject and issuer names are identical (not a proof of a valid self-signature). */
  selfIssued: boolean;
}

export interface CsrInfo {
  der: Uint8Array;
  /** The signed part (CertificationRequestInfo). */
  info: Uint8Array;
  version: number;
  subject: DistinguishedName;
  publicKey: PublicKeyInfo;
  signatureAlgorithm: SignatureAlgorithm;
  signature: Uint8Array;
  requestedExtensions: Extension[];
  subjectAltNames: GeneralName[];
  keyUsage: string[];
  extendedKeyUsage: string[];
  basicConstraints: BasicConstraints | null;
}

function guard<T>(work: () => T, code: X509ErrorCode): T {
  try {
    return work();
  } catch (error) {
    throw error instanceof DerError || error instanceof RangeError ? new X509Error(code) : error;
  }
}

function child(node: Asn1Node, index: number): Asn1Node {
  const value = node.children[index];

  if (!value) {
    throw new DerError('invalid');
  }

  return value;
}

function expectSequence(node: Asn1Node | undefined): Asn1Node {
  if (!node || !isUniversal(node, Tag.Sequence) || !node.constructed) {
    throw new DerError('invalid');
  }

  return node;
}

function oidOf(node: Asn1Node | undefined): string {
  if (!node || !isUniversal(node, Tag.Oid)) {
    throw new DerError('invalid');
  }

  return decodeOid(node.content);
}

// ---- Names ----

export function parseName(node: Asn1Node): DistinguishedName {
  expectSequence(node);

  const attributes: NameAttribute[] = [];

  for (const rdn of node.children) {
    if (!isUniversal(rdn, Tag.Set)) {
      throw new DerError('invalid');
    }

    for (const pair of rdn.children) {
      const oid = oidOf(expectSequence(pair).children[0]);
      const value = child(pair, 1);

      attributes.push({
        oid,
        name: oidName(oid) ?? oid,
        shortName: shortAttributeName(oid),
        value: isStringNode(value) ? decodeString(value) : `#${toHex(value.raw)}`,
      });
    }
  }

  return {
    attributes,
    text: attributes.map((attribute) => `${attribute.shortName}=${attribute.value}`).join(', '),
    der: node.raw,
  };
}

/** Names match when their DER is identical, or their attributes agree ignoring case and repeated spaces (RFC 5280 §7.1). */
export function sameName(a: DistinguishedName, b: DistinguishedName): boolean {
  if (a.der.length === b.der.length && a.der.every((byte, index) => byte === b.der[index])) {
    return true;
  }

  const canonical = (name: DistinguishedName) =>
    name.attributes.map((attribute) => `${attribute.oid}=${attribute.value.trim().replace(/\s+/g, ' ').toLowerCase()}`);
  const left = canonical(a);
  const right = canonical(b);

  return left.length > 0 && left.length === right.length && left.every((value, index) => value === right[index]);
}

export function commonName(name: DistinguishedName): string | null {
  return name.attributes.find((attribute) => attribute.oid === Oid.commonName)?.value ?? null;
}

// ---- Algorithms and keys ----

const signatureTable: Record<string, { scheme: SignatureScheme; hash: HashName | null }> = {
  '1.2.840.113549.1.1.2': { scheme: 'rsa', hash: 'MD2' },
  '1.2.840.113549.1.1.4': { scheme: 'rsa', hash: 'MD5' },
  '1.2.840.113549.1.1.5': { scheme: 'rsa', hash: 'SHA-1' },
  '1.3.14.3.2.29': { scheme: 'rsa', hash: 'SHA-1' },
  '1.2.840.113549.1.1.14': { scheme: 'rsa', hash: 'SHA-224' },
  '1.2.840.113549.1.1.11': { scheme: 'rsa', hash: 'SHA-256' },
  '1.2.840.113549.1.1.12': { scheme: 'rsa', hash: 'SHA-384' },
  '1.2.840.113549.1.1.13': { scheme: 'rsa', hash: 'SHA-512' },
  '1.2.840.10045.4.1': { scheme: 'ecdsa', hash: 'SHA-1' },
  '1.2.840.10045.4.3.1': { scheme: 'ecdsa', hash: 'SHA-224' },
  '1.2.840.10045.4.3.2': { scheme: 'ecdsa', hash: 'SHA-256' },
  '1.2.840.10045.4.3.3': { scheme: 'ecdsa', hash: 'SHA-384' },
  '1.2.840.10045.4.3.4': { scheme: 'ecdsa', hash: 'SHA-512' },
  [Oid.ed25519]: { scheme: 'ed25519', hash: null },
  [Oid.ed448]: { scheme: 'ed448', hash: null },
};

const hashByOid: Record<string, HashName> = {
  '1.3.14.3.2.26': 'SHA-1',
  '2.16.840.1.101.3.4.2.1': 'SHA-256',
  '2.16.840.1.101.3.4.2.2': 'SHA-384',
  '2.16.840.1.101.3.4.2.3': 'SHA-512',
  '2.16.840.1.101.3.4.2.4': 'SHA-224',
};

export function parseSignatureAlgorithm(node: Asn1Node): SignatureAlgorithm {
  expectSequence(node);

  const oid = oidOf(node.children[0]);

  if (oid === Oid.rsaPss) {
    // RSASSA-PSS-params: [0] hashAlgorithm, [1] maskGenAlgorithm, [2] saltLength (defaults: SHA-1, 20).
    const params = node.children[1];
    let hash: HashName = 'SHA-1';
    let saltLength = 20;

    for (const field of params?.children ?? []) {
      const inner = field.children[0];

      if (isContext(field, 0) && inner) {
        hash = hashByOid[oidOf(inner.children[0])] ?? hash;
      } else if (isContext(field, 2) && inner && isUniversal(inner, Tag.Integer)) {
        saltLength = Number(integerToBigInt(inner.content));
      }
    }

    return { oid, name: 'RSASSA-PSS', scheme: 'rsa-pss', hash, saltLength };
  }

  const entry = signatureTable[oid];

  return { oid, name: oidName(oid) ?? oid, scheme: entry?.scheme ?? 'unknown', hash: entry?.hash ?? null };
}

const curveBits: Record<string, number> = {
  'P-256': 256,
  'P-384': 384,
  'P-521': 521,
  secp256k1: 256,
  brainpoolP256r1: 256,
  brainpoolP384r1: 384,
};

export function parsePublicKey(node: Asn1Node): PublicKeyInfo {
  expectSequence(node);

  const algorithmNode = expectSequence(node.children[0]);
  const algorithmOid = oidOf(algorithmNode.children[0]);
  const keyNode = child(node, 1);

  if (!isUniversal(keyNode, Tag.BitString)) {
    throw new DerError('invalid');
  }

  const key = bitStringBytes(keyNode.content);
  const base = { algorithmOid, spki: node.raw };

  switch (algorithmOid) {
    case Oid.rsaEncryption: {
      const rsa = expectSequence(parseDer(key));

      return {
        ...base,
        algorithm: 'RSA',
        bits: bitLength(child(rsa, 0).content),
        curve: null,
        exponent: integerToBigInt(integerBytes(child(rsa, 1).content)).toString(),
      };
    }
    case Oid.ecPublicKey: {
      const curveOid = oidOf(algorithmNode.children[1]);
      const curve = oidName(curveOid) ?? curveOid;

      return { ...base, algorithm: 'EC', bits: curveBits[curve] ?? null, curve, exponent: null };
    }
    case Oid.ed25519:
      return { ...base, algorithm: 'Ed25519', bits: 256, curve: null, exponent: null };
    case Oid.ed448:
      return { ...base, algorithm: 'Ed448', bits: 456, curve: null, exponent: null };
    case Oid.x25519:
      return { ...base, algorithm: 'X25519', bits: 256, curve: null, exponent: null };
    case Oid.dsa:
      return { ...base, algorithm: 'DSA', bits: null, curve: null, exponent: null };
    default:
      return { ...base, algorithm: 'unknown', bits: null, curve: null, exponent: null };
  }
}

// ---- Extensions ----

function parseExtensions(list: Asn1Node): Extension[] {
  expectSequence(list);

  return list.children.map((entry) => {
    expectSequence(entry);

    const oid = oidOf(entry.children[0]);
    const second = child(entry, 1);
    const critical = isUniversal(second, Tag.Boolean) && (second.content[0] ?? 0) !== 0;
    const value = child(entry, critical || isUniversal(second, Tag.Boolean) ? 2 : 1);

    if (!isUniversal(value, Tag.OctetString)) {
      throw new DerError('invalid');
    }

    return { oid, name: oidName(oid) ?? oid, critical, value: value.content };
  });
}

function formatIp(bytes: Uint8Array): string {
  let value = 0n;

  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }

  if (bytes.length === 4) {
    return formatIpv4(value);
  }

  if (bytes.length === 16) {
    return formatIpv6(value);
  }

  // Name constraints carry address and mask (8 or 32 bytes); anything else is shown raw.
  return toHex(bytes, ':');
}

function parseGeneralName(node: Asn1Node): GeneralName {
  const text = () => new TextDecoder('latin1').decode(node.content).replace(/[^\x20-\x7e]/g, '');

  if (node.tag === 0 && node.constructed) {
    const oid = oidOf(node.children[0]);
    const inner = node.children[1]?.children[0];

    return {
      type: 'otherName',
      oid,
      value: inner && isStringNode(inner) ? decodeString(inner) : toHex(inner?.content ?? new Uint8Array()),
    };
  }

  switch (node.tag) {
    case 1:
      return { type: 'email', value: text() };
    case 2:
      return { type: 'dns', value: text() };
    case 4: {
      const name = node.children[0];

      return { type: 'directory', value: name ? parseName(name).text : '' };
    }
    case 6:
      return { type: 'uri', value: text() };
    case 7:
      return { type: 'ip', value: formatIp(node.content) };
    case 8:
      return { type: 'registeredId', value: decodeOid(node.content) };
    default:
      return { type: 'other', value: toHex(node.content) };
  }
}

function parseSubjectAltName(extension: Asn1Node): GeneralName[] {
  return expectSequence(extension).children.map(parseGeneralName);
}

const keyUsageNames = [
  'digitalSignature',
  'nonRepudiation',
  'keyEncipherment',
  'dataEncipherment',
  'keyAgreement',
  'keyCertSign',
  'cRLSign',
  'encipherOnly',
  'decipherOnly',
];

function parseKeyUsage(node: Asn1Node): string[] {
  if (!isUniversal(node, Tag.BitString)) {
    throw new DerError('invalid');
  }

  return bitStringFlags(node.content)
    .map((set, index) => (set ? keyUsageNames[index] : undefined))
    .filter((name): name is string => name !== undefined);
}

function parseBasicConstraints(node: Asn1Node): BasicConstraints {
  expectSequence(node);

  const [first, second] = node.children;
  const ca = first !== undefined && isUniversal(first, Tag.Boolean) && (first.content[0] ?? 0) !== 0;
  const length = ca ? second : first;

  return {
    ca,
    pathLength: length && isUniversal(length, Tag.Integer) ? Number(integerToBigInt(length.content)) : null,
  };
}

/** Context-specific [6] (uniformResourceIdentifier) values anywhere below `node`. */
function collectUris(node: Asn1Node): string[] {
  const found: string[] = [];

  for (const entry of node.children) {
    if (isContext(entry, 6) && !entry.constructed) {
      found.push(new TextDecoder('latin1').decode(entry.content).replace(/[^\x20-\x7e]/g, ''));
    } else {
      found.push(...collectUris(entry));
    }
  }

  return found;
}

function parseAccess(node: Asn1Node): AccessLocation[] {
  return expectSequence(node).children.flatMap((entry) => {
    const method = oidOf(entry.children[0]);
    const location = entry.children[1];

    if (!location || !isContext(location, 6)) {
      return [];
    }

    return [
      {
        method: method === Oid.ocsp ? 'ocsp' : method === Oid.caIssuers ? 'caIssuers' : 'other',
        uri: new TextDecoder('latin1').decode(location.content).replace(/[^\x20-\x7e]/g, ''),
      } as const,
    ];
  });
}

function parsePolicies(node: Asn1Node): PolicyInfo[] {
  return expectSequence(node).children.map((entry) => {
    const oid = oidOf(entry.children[0]);
    const cps: string[] = [];

    for (const qualifier of entry.children[1]?.children ?? []) {
      const value = qualifier.children[1];

      if (value && isStringNode(value)) {
        cps.push(decodeString(value));
      }
    }

    return { oid, name: oidName(oid) ?? null, cps };
  });
}

function countSignedTimestamps(value: Uint8Array): number {
  // The extension holds an OCTET STRING with a TLS-encoded list: 2-byte list length, then 2-byte-length entries.
  try {
    const inner = parseDer(value);

    if (!isUniversal(inner, Tag.OctetString) || inner.content.length < 2) {
      return 0;
    }

    const data = inner.content;
    let offset = 2;
    let count = 0;

    while (offset + 2 <= data.length) {
      offset += 2 + (((data[offset] ?? 0) << 8) | (data[offset + 1] ?? 0));
      count += 1;
    }

    return offset === data.length ? count : 0;
  } catch {
    return 0;
  }
}

interface ExtensionSummary {
  subjectAltNames: GeneralName[];
  keyUsage: string[];
  extendedKeyUsage: string[];
  basicConstraints: BasicConstraints | null;
  subjectKeyId: string | null;
  authorityKeyId: string | null;
  crlUrls: string[];
  access: AccessLocation[];
  policies: PolicyInfo[];
  sctCount: number;
}

function summarizeExtensions(extensions: readonly Extension[]): ExtensionSummary {
  const summary: ExtensionSummary = {
    subjectAltNames: [],
    keyUsage: [],
    extendedKeyUsage: [],
    basicConstraints: null,
    subjectKeyId: null,
    authorityKeyId: null,
    crlUrls: [],
    access: [],
    policies: [],
    sctCount: 0,
  };

  for (const extension of extensions) {
    // Extensions are individually tolerant: one with unexpected content stays visible as raw bytes only.
    try {
      switch (extension.oid) {
        case Oid.subjectAltName:
          summary.subjectAltNames = parseSubjectAltName(parseDer(extension.value));

          break;
        case Oid.keyUsage:
          summary.keyUsage = parseKeyUsage(parseDer(extension.value));

          break;
        case Oid.extKeyUsage:
          summary.extendedKeyUsage = expectSequence(parseDer(extension.value)).children.map((node) => oidOf(node));

          break;
        case Oid.basicConstraints:
          summary.basicConstraints = parseBasicConstraints(parseDer(extension.value));

          break;
        case Oid.subjectKeyId: {
          const node = parseDer(extension.value);

          summary.subjectKeyId = isUniversal(node, Tag.OctetString) ? toColonHex(node.content) : null;

          break;
        }
        case Oid.authorityKeyId: {
          const key = expectSequence(parseDer(extension.value)).children.find((node) => isContext(node, 0));

          summary.authorityKeyId = key ? toColonHex(key.content) : null;

          break;
        }
        case Oid.crlDistribution:
          summary.crlUrls = collectUris(parseDer(extension.value));

          break;
        case Oid.authorityInfoAccess:
          summary.access = parseAccess(parseDer(extension.value));

          break;
        case Oid.certificatePolicies:
          summary.policies = parsePolicies(parseDer(extension.value));

          break;
        case Oid.sct:
          summary.sctCount = countSignedTimestamps(extension.value);

          break;
        default:
      }
    } catch (error) {
      if (!(error instanceof DerError)) {
        throw error;
      }
    }
  }

  return summary;
}

// ---- Certificates and requests ----

export function parseCertificate(der: Uint8Array): CertificateInfo {
  return guard(() => {
    let root: Asn1Node;

    try {
      root = parseDer(der);
    } catch {
      throw new X509Error('malformed');
    }

    if (!isUniversal(root, Tag.Sequence) || root.children.length !== 3) {
      throw new X509Error('notCertificate');
    }

    const tbs = expectSequence(child(root, 0));
    const signatureAlgorithm = parseSignatureAlgorithm(child(root, 1));
    const signatureNode = child(root, 2);

    if (!isUniversal(signatureNode, Tag.BitString)) {
      throw new X509Error('notCertificate');
    }

    let index = 0;
    let version = 1;
    const first = child(tbs, 0);

    if (isContext(first, 0)) {
      version = Number(integerToBigInt(child(first, 0).content)) + 1;
      index = 1;
    }

    const serial = child(tbs, index);

    if (!isUniversal(serial, Tag.Integer)) {
      throw new X509Error('notCertificate');
    }

    const issuer = parseName(child(tbs, index + 2));
    const validity = expectSequence(child(tbs, index + 3));
    const notBefore = decodeTime(child(validity, 0));
    const notAfter = decodeTime(child(validity, 1));

    if (!notBefore || !notAfter) {
      throw new X509Error('malformed');
    }

    const subject = parseName(child(tbs, index + 4));
    const publicKey = parsePublicKey(child(tbs, index + 5));
    const extensionsNode = tbs.children.find((node) => isContext(node, 3));
    const extensions = extensionsNode ? parseExtensions(child(extensionsNode, 0)) : [];

    return {
      der,
      tbs: tbs.raw,
      version,
      serialHex: toColonHex(integerBytes(serial.content)),
      signatureAlgorithm,
      signature: bitStringBytes(signatureNode.content),
      issuer,
      subject,
      notBefore,
      notAfter,
      publicKey,
      extensions,
      ...summarizeExtensions(extensions),
      selfIssued: sameName(issuer, subject),
    };
  }, 'malformed');
}

export function parseCsr(der: Uint8Array): CsrInfo {
  return guard(() => {
    let root: Asn1Node;

    try {
      root = parseDer(der);
    } catch {
      throw new X509Error('malformed');
    }

    if (!isUniversal(root, Tag.Sequence) || root.children.length !== 3) {
      throw new X509Error('notCsr');
    }

    const info = expectSequence(child(root, 0));
    const versionNode = child(info, 0);

    // A CSR starts with INTEGER 0; a certificate starts with [0] or a larger structure, which fails here.
    if (!isUniversal(versionNode, Tag.Integer)) {
      throw new X509Error('notCsr');
    }

    const signatureNode = child(root, 2);

    if (!isUniversal(signatureNode, Tag.BitString)) {
      throw new X509Error('notCsr');
    }

    const attributes = info.children.find((node) => isContext(node, 0));
    let requestedExtensions: Extension[] = [];

    for (const attribute of attributes?.children ?? []) {
      if (oidOf(attribute.children[0]) === Oid.extensionRequest) {
        const values = child(attribute, 1).children[0];

        requestedExtensions = values ? parseExtensions(values) : [];
      }
    }

    const summary = summarizeExtensions(requestedExtensions);

    return {
      der,
      info: info.raw,
      version: Number(integerToBigInt(versionNode.content)) + 1,
      subject: parseName(child(info, 1)),
      publicKey: parsePublicKey(child(info, 2)),
      signatureAlgorithm: parseSignatureAlgorithm(child(root, 1)),
      signature: bitStringBytes(signatureNode.content),
      requestedExtensions,
      subjectAltNames: summary.subjectAltNames,
      keyUsage: summary.keyUsage,
      extendedKeyUsage: summary.extendedKeyUsage,
      basicConstraints: summary.basicConstraints,
    };
  }, 'malformed');
}

// ---- Fingerprints, validity and signature verification ----

export async function fingerprint(bytes: Uint8Array, algorithm: 'SHA-1' | 'SHA-256'): Promise<string> {
  const copy = new Uint8Array(bytes);

  return toColonHex(new Uint8Array(await globalThis.crypto.subtle.digest(algorithm, copy)));
}

export type ValidityState = 'valid' | 'expired' | 'notYetValid';

export interface Validity {
  state: ValidityState;
  /** Whole days until expiry (valid), since expiry (expired) or until it starts (notYetValid). */
  days: number;
  /** Total lifetime in whole days. */
  lifetimeDays: number;
}

const DAY_MS = 86_400_000;

export function validityAt(notBefore: Date, notAfter: Date, now: Date): Validity {
  const lifetimeDays = Math.floor((notAfter.getTime() - notBefore.getTime()) / DAY_MS);

  if (now < notBefore) {
    return { state: 'notYetValid', days: Math.ceil((notBefore.getTime() - now.getTime()) / DAY_MS), lifetimeDays };
  }

  if (now > notAfter) {
    return { state: 'expired', days: Math.floor((now.getTime() - notAfter.getTime()) / DAY_MS), lifetimeDays };
  }

  return { state: 'valid', days: Math.floor((notAfter.getTime() - now.getTime()) / DAY_MS), lifetimeDays };
}

export type VerifyOutcome = 'valid' | 'invalid' | 'unsupported';

const namedCurves: Record<string, { name: 'P-256' | 'P-384' | 'P-521'; size: number }> = {
  'P-256': { name: 'P-256', size: 32 },
  'P-384': { name: 'P-384', size: 48 },
  'P-521': { name: 'P-521', size: 66 },
};

/** ECDSA signatures are DER SEQUENCE { r, s } but WebCrypto wants the fixed-width r || s form. */
function ecdsaToRaw(signature: Uint8Array, size: number): Uint8Array<ArrayBuffer> | null {
  try {
    const pair = parseDer(signature);
    const [r, s] = pair.children;

    if (!r || !s || !isUniversal(r, Tag.Integer) || !isUniversal(s, Tag.Integer)) {
      return null;
    }

    const out = new Uint8Array(size * 2);

    for (const [value, offset] of [
      [integerBytes(r.content), 0],
      [integerBytes(s.content), size],
    ] as const) {
      if (value.length > size) {
        return null;
      }

      out.set(value, offset + size - value.length);
    }

    return out;
  } catch {
    return null;
  }
}

/** A key of a known, different family cannot have produced the signature (an RSA key never signs ECDSA). */
function mismatchedKey(key: PublicKeyInfo, expected: KeyAlgorithm): boolean {
  return key.algorithm !== expected && key.algorithm !== 'unknown' && key.algorithm !== 'DSA';
}

/**
 * Verifies `signature` over `data` with the issuer's public key using WebCrypto. Algorithms the browser cannot verify
 * (DSA, MD5/MD2/SHA-224 RSA, Ed448, brainpool curves) report `unsupported` rather than guessing.
 */
export async function verifySignature(
  algorithm: SignatureAlgorithm,
  data: Uint8Array,
  signature: Uint8Array,
  issuerKey: PublicKeyInfo,
): Promise<VerifyOutcome> {
  const subtle = globalThis.crypto.subtle;
  const spki = new Uint8Array(issuerKey.spki);
  const payload = new Uint8Array(data);
  const sig = new Uint8Array(signature);

  try {
    if (algorithm.scheme === 'rsa' || algorithm.scheme === 'rsa-pss') {
      const hash = algorithm.hash;

      if (mismatchedKey(issuerKey, 'RSA')) {
        return 'invalid';
      }

      if (issuerKey.algorithm !== 'RSA' || !hash || !['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'].includes(hash)) {
        return 'unsupported';
      }

      const name = algorithm.scheme === 'rsa' ? 'RSASSA-PKCS1-v1_5' : 'RSA-PSS';
      const key = await subtle.importKey('spki', spki, { name, hash }, false, ['verify']);
      const params = algorithm.scheme === 'rsa' ? name : { name, saltLength: algorithm.saltLength ?? 20 };

      return (await subtle.verify(params, key, sig, payload)) ? 'valid' : 'invalid';
    }

    if (algorithm.scheme === 'ecdsa') {
      const curve = namedCurves[issuerKey.curve ?? ''];
      const hash = algorithm.hash;

      if (mismatchedKey(issuerKey, 'EC')) {
        return 'invalid';
      }

      if (
        issuerKey.algorithm !== 'EC' ||
        !curve ||
        !hash ||
        !['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'].includes(hash)
      ) {
        return 'unsupported';
      }

      const raw = ecdsaToRaw(sig, curve.size);

      if (!raw) {
        return 'invalid';
      }

      const key = await subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: curve.name }, false, ['verify']);

      return (await subtle.verify({ name: 'ECDSA', hash }, key, raw, payload)) ? 'valid' : 'invalid';
    }

    if (algorithm.scheme === 'ed25519' && mismatchedKey(issuerKey, 'Ed25519')) {
      return 'invalid';
    }

    if (algorithm.scheme === 'ed25519' && issuerKey.algorithm === 'Ed25519') {
      const key = await subtle.importKey('spki', spki, 'Ed25519', false, ['verify']);

      return (await subtle.verify('Ed25519', key, sig, payload)) ? 'valid' : 'invalid';
    }
  } catch {
    // A key the browser refuses to import is not evidence of a forged signature.
    return 'unsupported';
  }

  return 'unsupported';
}

export function verifyCertificateSignature(subject: CertificateInfo, issuerKey: PublicKeyInfo): Promise<VerifyOutcome> {
  return verifySignature(subject.signatureAlgorithm, subject.tbs, subject.signature, issuerKey);
}

export function verifyCsrSignature(csr: CsrInfo): Promise<VerifyOutcome> {
  return verifySignature(csr.signatureAlgorithm, csr.info, csr.signature, csr.publicKey);
}

/** Splits concatenated DER structures, as found in some bundles. Returns the input as a single item otherwise. */
export function splitDer(bytes: Uint8Array): Uint8Array[] {
  try {
    return parseSequenceOf(bytes).map((node) => node.raw);
  } catch {
    return [bytes];
  }
}

// ---- Findings ----

export type FindingId =
  | 'expired'
  | 'notYetValid'
  | 'expiresSoon'
  | 'weakSignature'
  | 'weakKey'
  | 'selfSigned'
  | 'noSan'
  | 'longLifetime'
  | 'caCertificate'
  | 'noServerAuth';

export type FindingSeverity = 'danger' | 'warn' | 'info';

export interface Finding {
  id: FindingId;
  severity: FindingSeverity;
  /** Values for the translated message. */
  values?: Record<string, number | string>;
}

const weakHashes: readonly HashName[] = ['MD2', 'MD5', 'SHA-1'];

export function weakSignatureHash(algorithm: SignatureAlgorithm): boolean {
  return algorithm.hash !== null && weakHashes.includes(algorithm.hash);
}

export function weakKey(key: PublicKeyInfo): boolean {
  return (
    (key.algorithm === 'RSA' && key.bits !== null && key.bits < 2048) ||
    (key.algorithm === 'EC' && key.bits !== null && key.bits < 256)
  );
}

/** Objective, explainable checks. They describe the certificate; they do not replace a real trust evaluation. */
export function assessCertificate(certificate: CertificateInfo, now: Date): Finding[] {
  const findings: Finding[] = [];
  const validity = validityAt(certificate.notBefore, certificate.notAfter, now);

  if (validity.state === 'expired') {
    findings.push({ id: 'expired', severity: 'danger', values: { days: validity.days } });
  } else if (validity.state === 'notYetValid') {
    findings.push({ id: 'notYetValid', severity: 'danger', values: { days: validity.days } });
  } else if (validity.days <= 30) {
    findings.push({ id: 'expiresSoon', severity: 'warn', values: { days: validity.days } });
  }

  if (weakSignatureHash(certificate.signatureAlgorithm)) {
    findings.push({
      id: 'weakSignature',
      severity: 'danger',
      values: { algorithm: certificate.signatureAlgorithm.name },
    });
  }

  if (weakKey(certificate.publicKey)) {
    findings.push({ id: 'weakKey', severity: 'danger', values: { bits: certificate.publicKey.bits ?? 0 } });
  }

  const isCa = certificate.basicConstraints?.ca === true;

  if (certificate.selfIssued && !isCa) {
    findings.push({ id: 'selfSigned', severity: 'warn' });
  }

  const forServers = certificate.extendedKeyUsage.length === 0 || certificate.extendedKeyUsage.includes(Oid.serverAuth);

  if (!isCa && forServers && certificate.subjectAltNames.length === 0) {
    findings.push({ id: 'noSan', severity: 'warn' });
  }

  if (!isCa && validity.lifetimeDays > 398 && !certificate.selfIssued) {
    findings.push({ id: 'longLifetime', severity: 'info', values: { days: validity.lifetimeDays } });
  }

  if (isCa) {
    findings.push({ id: 'caCertificate', severity: 'info' });
  } else if (certificate.extendedKeyUsage.length > 0 && !certificate.extendedKeyUsage.includes(Oid.serverAuth)) {
    findings.push({ id: 'noServerAuth', severity: 'info' });
  }

  return findings;
}
