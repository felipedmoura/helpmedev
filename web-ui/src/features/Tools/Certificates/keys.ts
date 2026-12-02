import {
  bitStringBytes,
  concatBytes,
  decodeOid,
  DerError,
  encodeOid,
  encodeTlv,
  encodeUnsignedInteger,
  isContext,
  isUniversal,
  parseDer,
  Tag,
  type Asn1Node,
} from './der';
import { Oid } from './oids';
import type { PemBlock } from './pem';
import { toHex } from './pem';
import { parseCertificate, parseCsr, parsePublicKey, X509Error, type PublicKeyInfo } from './x509';

/** What a PEM block is, as far as key matching is concerned. */
export type MaterialKind = 'certificate' | 'csr' | 'privateKey' | 'publicKey';

export type MaterialProblem = 'encrypted' | 'unsupported' | 'malformed' | 'unknownType';

export interface Material {
  kind: MaterialKind | null;
  /** Subject common name or key description, for display. */
  label: string;
  publicKey: PublicKeyInfo | null;
  /** SHA-256 of the DER SubjectPublicKeyInfo, lowercase hex: equal fingerprints mean the same key pair. */
  keyFingerprint: string | null;
  problem: MaterialProblem | null;
}

const NULL_NODE = Uint8Array.of(0x05, 0x00);
const SEQUENCE = 0x30;
const BIT_STRING = 0x03;

function buildSpki(algorithm: Uint8Array, key: Uint8Array): Uint8Array {
  return encodeTlv(
    SEQUENCE,
    concatBytes(encodeTlv(SEQUENCE, algorithm), encodeTlv(BIT_STRING, concatBytes(Uint8Array.of(0), key))),
  );
}

function rsaSpki(modulus: Uint8Array, exponent: Uint8Array): Uint8Array {
  const key = encodeTlv(SEQUENCE, concatBytes(encodeUnsignedInteger(modulus), encodeUnsignedInteger(exponent)));

  return buildSpki(concatBytes(encodeOid(Oid.rsaEncryption), NULL_NODE), key);
}

function ecSpki(curveOid: string, point: Uint8Array): Uint8Array {
  return buildSpki(concatBytes(encodeOid(Oid.ecPublicKey), encodeOid(curveOid)), point);
}

function spkiFromPkcs1Private(node: Asn1Node): Uint8Array {
  // RSAPrivateKey: version, modulus, publicExponent, privateExponent, ...
  const [version, modulus, exponent] = node.children;

  if (!version || !modulus || !exponent || !isUniversal(modulus, Tag.Integer) || !isUniversal(exponent, Tag.Integer)) {
    throw new DerError('invalid');
  }

  return rsaSpki(modulus.content, exponent.content);
}

/** ECPrivateKey: version, privateKey, [0] parameters, [1] publicKey. The public point is optional in the format. */
function spkiFromEcPrivate(node: Asn1Node, curveOid: string | null): Uint8Array | null {
  const parameters = node.children.find((child) => isContext(child, 0));
  const publicKey = node.children.find((child) => isContext(child, 1));
  const curve = curveOid ?? (parameters?.children[0] ? decodeOid(parameters.children[0].content) : null);
  const point = publicKey?.children[0];

  if (!curve || !point || !isUniversal(point, Tag.BitString)) {
    return null;
  }

  return ecSpki(curve, bitStringBytes(point.content));
}

/** Rebuilds the SubjectPublicKeyInfo of a private key without ever exporting or storing the private parts. */
function spkiFromPrivateKey(block: PemBlock): Uint8Array | null {
  const root = parseDer(block.der);

  if (!isUniversal(root, Tag.Sequence)) {
    throw new DerError('invalid');
  }

  if (block.label === 'RSA PRIVATE KEY') {
    return spkiFromPkcs1Private(root);
  }

  if (block.label === 'EC PRIVATE KEY') {
    return spkiFromEcPrivate(root, null);
  }

  // PKCS#8: version, AlgorithmIdentifier, OCTET STRING containing the algorithm-specific private key.
  const [, algorithm, privateKey] = root.children;
  const oid = algorithm?.children[0];

  if (!algorithm || !privateKey || !oid || !isUniversal(privateKey, Tag.OctetString)) {
    throw new DerError('invalid');
  }

  const algorithmOid = decodeOid(oid.content);
  const inner = parseDer(privateKey.content);

  if (algorithmOid === Oid.rsaEncryption) {
    return spkiFromPkcs1Private(inner);
  }

  if (algorithmOid === Oid.ecPublicKey) {
    const curve = algorithm.children[1];

    return spkiFromEcPrivate(inner, curve && isUniversal(curve, Tag.Oid) ? decodeOid(curve.content) : null);
  }

  return null;
}

function spkiFromPublicBlock(block: PemBlock): Uint8Array {
  if (block.label === 'RSA PUBLIC KEY') {
    const root = parseDer(block.der);
    const [modulus, exponent] = root.children;

    if (!modulus || !exponent) {
      throw new DerError('invalid');
    }

    return rsaSpki(modulus.content, exponent.content);
  }

  return block.der;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  return toHex(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new Uint8Array(bytes))));
}

async function describePublicKey(spki: Uint8Array): Promise<{ publicKey: PublicKeyInfo; keyFingerprint: string }> {
  return { publicKey: parsePublicKey(parseDer(spki)), keyFingerprint: await sha256Hex(spki) };
}

const unknown = (problem: MaterialProblem): Material => ({
  kind: null,
  label: '',
  publicKey: null,
  keyFingerprint: null,
  problem,
});

/** Classifies one PEM/DER block and derives the fingerprint of its public key. Never throws on bad input. */
export async function describeMaterial(block: PemBlock): Promise<Material> {
  if (block.encrypted) {
    return { ...unknown('encrypted'), kind: 'privateKey' };
  }

  try {
    switch (block.label) {
      case 'CERTIFICATE':
      case 'TRUSTED CERTIFICATE':
      case 'X509 CERTIFICATE': {
        const certificate = parseCertificate(block.der);

        return {
          kind: 'certificate',
          label: certificate.subject.text,
          problem: null,
          ...(await describePublicKey(certificate.publicKey.spki)),
        };
      }
      case 'CERTIFICATE REQUEST':
      case 'NEW CERTIFICATE REQUEST': {
        const csr = parseCsr(block.der);

        return {
          kind: 'csr',
          label: csr.subject.text,
          problem: null,
          ...(await describePublicKey(csr.publicKey.spki)),
        };
      }
      case 'PUBLIC KEY':
      case 'RSA PUBLIC KEY':
        return {
          kind: 'publicKey',
          label: '',
          problem: null,
          ...(await describePublicKey(spkiFromPublicBlock(block))),
        };
      case 'PRIVATE KEY':
      case 'RSA PRIVATE KEY':
      case 'EC PRIVATE KEY': {
        const spki = spkiFromPrivateKey(block);

        return spki
          ? { kind: 'privateKey', label: '', problem: null, ...(await describePublicKey(spki)) }
          : { ...unknown('unsupported'), kind: 'privateKey' };
      }
      default:
        return unknown('unknownType');
    }
  } catch (error) {
    if (error instanceof DerError || error instanceof X509Error) {
      return unknown('malformed');
    }

    throw error;
  }
}

export interface MatchGroup {
  fingerprint: string;
  /** Indexes into the analyzed materials. */
  members: number[];
}

/** Groups items that share a public key. Items without a derivable key are left out. */
export function groupByKey(items: readonly Material[]): MatchGroup[] {
  const groups = new Map<string, number[]>();

  items.forEach((item, index) => {
    if (item.keyFingerprint) {
      groups.set(item.keyFingerprint, [...(groups.get(item.keyFingerprint) ?? []), index]);
    }
  });

  return [...groups.entries()].map(([fingerprint, members]) => ({ fingerprint, members }));
}
