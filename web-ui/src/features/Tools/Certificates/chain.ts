import {
  sameName,
  validityAt,
  verifyCertificateSignature,
  weakKey,
  weakSignatureHash,
  type CertificateInfo,
  type FindingSeverity,
  type VerifyOutcome,
} from './x509';

export type ChainIssueId =
  | 'badSignature'
  | 'unverifiedSignature'
  | 'issuerNotCa'
  | 'outOfOrder'
  | 'incomplete'
  | 'unrelated'
  | 'duplicate'
  | 'expired'
  | 'notYetValid'
  | 'weakSignature'
  | 'weakKey'
  | 'hostnameMismatch'
  | 'leafIsCa';

export interface ChainIssue {
  id: ChainIssueId;
  severity: FindingSeverity;
  /** Index of the certificate the issue is about, when it is about one. */
  index?: number;
  /** Index of the issuing certificate, for link problems. */
  issuer?: number;
}

export interface ChainLink {
  index: number;
  /** Index of the certificate that issued this one (itself when self-signed), or null when it was not supplied. */
  issuerIndex: number | null;
  signature: VerifyOutcome | null;
}

export interface ChainReport {
  links: ChainLink[];
  issues: ChainIssue[];
  /** True when the list runs leaf → … → self-signed root with every signature verified. */
  complete: boolean;
}

export interface ChainOptions {
  now: Date;
  hostname?: string;
}

/** SAN match as browsers do it (RFC 9525): a wildcard covers exactly one whole left-most label; the CN is ignored. */
export function matchesHostname(certificate: CertificateInfo, hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');

  if (host === '') {
    return false;
  }

  return certificate.subjectAltNames.some((name) => {
    if (name.type === 'ip') {
      return name.value.toLowerCase() === host;
    }

    if (name.type !== 'dns') {
      return false;
    }

    const pattern = name.value.toLowerCase().replace(/\.$/, '');

    if (!pattern.startsWith('*.')) {
      return pattern === host;
    }

    const suffix = pattern.slice(1);
    const label = host.slice(0, host.length - suffix.length);

    return host.endsWith(suffix) && label.length > 0 && !label.includes('.');
  });
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

/** A key identifier mismatch rules a candidate out; absent identifiers rule nothing out. */
function keyIdsAllow(subject: CertificateInfo, candidate: CertificateInfo): boolean {
  return !subject.authorityKeyId || !candidate.subjectKeyId || subject.authorityKeyId === candidate.subjectKeyId;
}

async function findIssuer(
  certificates: readonly CertificateInfo[],
  index: number,
): Promise<{ issuerIndex: number; signature: VerifyOutcome } | null> {
  const subject = certificates[index];

  if (!subject) {
    return null;
  }

  let fallback: { issuerIndex: number; signature: VerifyOutcome } | null = null;

  for (const [candidateIndex, candidate] of certificates.entries()) {
    // A certificate issued by itself is a root; another certificate with the same name and key is a duplicate, not an issuer.
    if (!sameName(subject.issuer, candidate.subject) || !keyIdsAllow(subject, candidate)) {
      continue;
    }

    if (candidateIndex === index && !subject.selfIssued) {
      continue;
    }

    const signature = await verifyCertificateSignature(subject, candidate.publicKey);

    if (signature === 'valid') {
      return { issuerIndex: candidateIndex, signature };
    }

    fallback ??= { issuerIndex: candidateIndex, signature };
  }

  return fallback;
}

export async function analyzeChain(
  certificates: readonly CertificateInfo[],
  options: ChainOptions,
): Promise<ChainReport> {
  const links: ChainLink[] = [];
  const issues: ChainIssue[] = [];

  for (const [index] of certificates.entries()) {
    const found = await findIssuer(certificates, index);

    links.push({ index, issuerIndex: found?.issuerIndex ?? null, signature: found?.signature ?? null });
  }

  const issuedSomething = new Set(
    links.flatMap((link) => (link.issuerIndex !== null && link.issuerIndex !== link.index ? [link.issuerIndex] : [])),
  );

  for (const [index, certificate] of certificates.entries()) {
    const link = links[index];
    const issuer = link?.issuerIndex !== null && link ? certificates[link.issuerIndex] : undefined;

    for (const earlier of certificates.slice(0, index)) {
      if (sameBytes(earlier.der, certificate.der)) {
        issues.push({ id: 'duplicate', severity: 'warn', index });

        break;
      }
    }

    const validity = validityAt(certificate.notBefore, certificate.notAfter, options.now);

    if (validity.state === 'expired') {
      issues.push({ id: 'expired', severity: 'danger', index });
    } else if (validity.state === 'notYetValid') {
      issues.push({ id: 'notYetValid', severity: 'danger', index });
    }

    // Root certificates are trusted by identity, so a SHA-1 root signature is harmless; intermediates and leaves are not.
    if (weakSignatureHash(certificate.signatureAlgorithm) && !certificate.selfIssued) {
      issues.push({ id: 'weakSignature', severity: 'danger', index });
    }

    if (weakKey(certificate.publicKey)) {
      issues.push({ id: 'weakKey', severity: 'danger', index });
    }

    if (!link || link.issuerIndex === null) {
      const alone = certificates.length === 1;

      // Servers normally omit the root, so a missing issuer is only a problem when other certificates were supplied.
      if (!alone && !issuedSomething.has(index) && index !== 0) {
        issues.push({ id: 'unrelated', severity: 'warn', index });
      } else if (index === certificates.length - 1 || alone) {
        issues.push({ id: 'incomplete', severity: alone ? 'info' : 'warn', index });
      }

      continue;
    }

    if (link.signature === 'invalid') {
      issues.push({ id: 'badSignature', severity: 'danger', index, issuer: link.issuerIndex });
    } else if (link.signature === 'unsupported') {
      issues.push({ id: 'unverifiedSignature', severity: 'info', index, issuer: link.issuerIndex });
    }

    if (issuer && link.issuerIndex !== index) {
      const canSign =
        issuer.basicConstraints?.ca === true &&
        (issuer.keyUsage.length === 0 || issuer.keyUsage.includes('keyCertSign'));

      if (!canSign) {
        issues.push({ id: 'issuerNotCa', severity: 'danger', index, issuer: link.issuerIndex });
      }
    }
  }

  const first = certificates[0];

  if (first?.basicConstraints?.ca === true && certificates.length > 1 && !first.selfIssued) {
    issues.push({ id: 'leafIsCa', severity: 'info', index: 0 });
  }

  if (
    links.some(
      (link) => link.issuerIndex !== null && link.issuerIndex !== link.index && link.issuerIndex !== link.index + 1,
    )
  ) {
    issues.push({ id: 'outOfOrder', severity: 'warn' });
  }

  if (options.hostname?.trim() && first && !matchesHostname(first, options.hostname)) {
    issues.push({ id: 'hostnameMismatch', severity: 'danger', index: 0 });
  }

  const last = links[links.length - 1];
  const complete =
    certificates.length > 0 &&
    last?.issuerIndex === certificates.length - 1 &&
    links.every((link) => link.signature === 'valid' && link.issuerIndex !== null);

  return { links, issues, complete };
}
