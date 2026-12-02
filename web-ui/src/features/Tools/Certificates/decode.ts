import { guessDerLabel } from './input';
import { decodeLoose, parsePem, type PemBlock, type PemFailure } from './pem';
import { parseCertificate, parseCsr, X509Error, type CertificateInfo, type CsrInfo } from './x509';

export type ReadError =
  PemFailure | 'malformed' | 'notCertificate' | 'notCsr' | 'csrGiven' | 'certGiven' | 'privateKey' | 'unsupportedBlock';

const CERTIFICATE_LABELS = ['CERTIFICATE', 'TRUSTED CERTIFICATE', 'X509 CERTIFICATE'];
const CSR_LABELS = ['CERTIFICATE REQUEST', 'NEW CERTIFICATE REQUEST'];
const PRIVATE_KEY_LABELS = [
  'PRIVATE KEY',
  'RSA PRIVATE KEY',
  'EC PRIVATE KEY',
  'ENCRYPTED PRIVATE KEY',
  'DSA PRIVATE KEY',
];

/** Blocks from armored PEM, or a bare Base64/hex DER structure (labelled by what it parses as). */
export function readBlocks(text: string): { ok: true; blocks: PemBlock[] } | { ok: false; error: PemFailure } {
  const pem = parsePem(text);

  if (pem.ok) {
    return pem;
  }

  if (pem.reason === 'invalid') {
    const der = decodeLoose(text);

    if (der) {
      return { ok: true, blocks: [{ label: guessDerLabel(der), der, encrypted: false }] };
    }
  }

  return { ok: false, error: pem.reason };
}

interface Tally {
  ignored: number;
  privateKey: boolean;
  certificateBlocks: PemBlock[];
  csrBlocks: PemBlock[];
}

function sort(blocks: readonly PemBlock[]): Tally {
  const tally: Tally = { ignored: 0, privateKey: false, certificateBlocks: [], csrBlocks: [] };

  for (const block of blocks) {
    if (PRIVATE_KEY_LABELS.includes(block.label)) {
      // Private keys are never parsed by the certificate tools.
      tally.privateKey = true;
    } else if (CERTIFICATE_LABELS.includes(block.label)) {
      tally.certificateBlocks.push(block);
    } else if (CSR_LABELS.includes(block.label)) {
      tally.csrBlocks.push(block);
    } else {
      tally.ignored += 1;
    }
  }

  return tally;
}

export interface CertificateRead {
  certificates: CertificateInfo[];
  /** Blocks skipped because they are not certificates (CSRs, keys, parameters…). */
  ignored: number;
  sawPrivateKey: boolean;
  error: ReadError | null;
}

function failure(error: ReadError, extra: Partial<CertificateRead> = {}): CertificateRead {
  return { certificates: [], ignored: 0, sawPrivateKey: false, error, ...extra };
}

export function readCertificates(text: string): CertificateRead {
  const read = readBlocks(text);

  if (!read.ok) {
    return failure(read.error);
  }

  const tally = sort(read.blocks);

  try {
    const certificates = tally.certificateBlocks.map((block) => parseCertificate(block.der));

    if (certificates.length === 0) {
      const error: ReadError =
        tally.csrBlocks.length > 0 ? 'csrGiven' : tally.privateKey ? 'privateKey' : 'unsupportedBlock';

      return failure(error);
    }

    return {
      certificates,
      ignored: tally.ignored + tally.csrBlocks.length,
      sawPrivateKey: tally.privateKey,
      error: null,
    };
  } catch (error) {
    if (error instanceof X509Error) {
      return failure(error.code === 'notCsr' ? 'notCertificate' : error.code);
    }

    throw error;
  }
}

export interface CsrRead {
  requests: CsrInfo[];
  ignored: number;
  sawPrivateKey: boolean;
  error: ReadError | null;
}

export function readCsrs(text: string): CsrRead {
  const read = readBlocks(text);

  if (!read.ok) {
    return { requests: [], ignored: 0, sawPrivateKey: false, error: read.error };
  }

  const tally = sort(read.blocks);
  const empty = { requests: [], ignored: 0, sawPrivateKey: false };

  try {
    const requests = tally.csrBlocks.map((block) => parseCsr(block.der));

    if (requests.length === 0) {
      const error: ReadError =
        tally.certificateBlocks.length > 0 ? 'certGiven' : tally.privateKey ? 'privateKey' : 'unsupportedBlock';

      return { ...empty, error };
    }

    return {
      requests,
      ignored: tally.ignored + tally.certificateBlocks.length,
      sawPrivateKey: tally.privateKey,
      error: null,
    };
  } catch (error) {
    if (error instanceof X509Error) {
      return { ...empty, error: error.code === 'notCertificate' ? 'notCsr' : error.code };
    }

    throw error;
  }
}
