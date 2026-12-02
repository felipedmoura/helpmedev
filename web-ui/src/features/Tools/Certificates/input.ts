import { parseDer } from './der';
import { bytesToBlocks, MAX_INPUT_BYTES, toPem } from './pem';
import { parseCertificate, parseCsr, parsePublicKey } from './x509';

/** Best-guess PEM label for a raw DER structure, so opened .cer/.der/.key files can be shown as PEM text. */
export function guessDerLabel(der: Uint8Array): string {
  const attempts: [string, () => unknown][] = [
    ['CERTIFICATE', () => parseCertificate(der)],
    ['CERTIFICATE REQUEST', () => parseCsr(der)],
    ['PUBLIC KEY', () => parsePublicKey(parseDer(der))],
  ];

  for (const [label, attempt] of attempts) {
    try {
      attempt();

      return label;
    } catch {
      // Not this type: try the next one.
    }
  }

  // PKCS#8 and PKCS#1 private keys, CMS and anything else: the generic label lets the ASN.1 inspector show it.
  return 'DATA';
}

export type OpenedFile = { ok: true; text: string } | { ok: false; reason: 'tooLarge' | 'unreadable' };

/** Turns a chosen file into PEM text: armored files are used as they are, raw DER is wrapped. */
export async function openCertificateFile(file: File): Promise<OpenedFile> {
  if (file.size > MAX_INPUT_BYTES) {
    return { ok: false, reason: 'tooLarge' };
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const blocks = bytesToBlocks(bytes);

    if (blocks.ok && blocks.blocks[0]?.label === 'DER') {
      return { ok: true, text: toPem(guessDerLabel(bytes), bytes) };
    }

    return { ok: true, text: new TextDecoder('utf-8', { fatal: false }).decode(bytes) };
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
}
