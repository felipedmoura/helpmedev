import { lazy } from 'react';
import { FilePlus2, FileKey2, FileSearch, Link2, ShieldCheck, Workflow } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import {
  asn1Messages,
  certificateChainMessages,
  certificateDecoderMessages,
  csrDecoderMessages,
  certificateGeneratorMessages,
  keyMatcherMessages,
} from './messages';

/** Certificate material is parsed and verified in the browser (WebCrypto): it is never sent anywhere. */
export const certificateDecoder = defineTool({
  id: 'certificate-decoder',
  category: ToolCategory.Security,
  icon: ShieldCheck,
  tags: [
    'x509',
    'ssl',
    'tls',
    'certificate',
    'certificado',
    'pem',
    'der',
    'crt',
    'cer',
    'openssl x509',
    'san',
    'expiry',
    'validade',
    'icp-brasil',
    'fingerprint',
  ],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./CertificateDecoder')),
  messages: certificateDecoderMessages,
  references: [
    { label: 'RFC 5280 (X.509)', url: 'https://www.rfc-editor.org/rfc/rfc5280' },
    { label: 'RFC 9525 (Service identity)', url: 'https://www.rfc-editor.org/rfc/rfc9525' },
  ],
});

export const csrDecoder = defineTool({
  id: 'csr-decoder',
  category: ToolCategory.Security,
  icon: FileSearch,
  tags: ['csr', 'pkcs10', 'certificate request', 'requisicao', 'openssl req', 'pem', 'san'],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./CsrDecoder')),
  messages: csrDecoderMessages,
  references: [{ label: 'RFC 2986 (PKCS #10)', url: 'https://www.rfc-editor.org/rfc/rfc2986' }],
});

export const certificateChain = defineTool({
  id: 'certificate-chain',
  category: ToolCategory.Security,
  icon: Link2,
  tags: ['chain', 'cadeia', 'intermediate', 'intermediario', 'root', 'bundle', 'fullchain', 'ssl', 'tls', 'hostname'],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./ChainChecker')),
  messages: certificateChainMessages,
  references: [
    { label: 'RFC 5280 §6 (Path validation)', url: 'https://www.rfc-editor.org/rfc/rfc5280#section-6' },
    { label: 'RFC 9525 (Service identity)', url: 'https://www.rfc-editor.org/rfc/rfc9525' },
  ],
});

export const keyMatcher = defineTool({
  id: 'certificate-key-matcher',
  category: ToolCategory.Security,
  icon: FileKey2,
  tags: ['private key', 'chave privada', 'match', 'modulus', 'csr', 'certificate', 'openssl', 'pkcs8', 'rsa', 'ecdsa'],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./KeyMatcher')),
  messages: keyMatcherMessages,
  references: [
    { label: 'RFC 5958 (PKCS #8)', url: 'https://www.rfc-editor.org/rfc/rfc5958' },
    {
      label: 'RFC 5280 §4.1.2.7 (SubjectPublicKeyInfo)',
      url: 'https://www.rfc-editor.org/rfc/rfc5280#section-4.1.2.7',
    },
  ],
});

export const asn1Inspector = defineTool({
  id: 'asn1-inspector',
  category: ToolCategory.Converters,
  icon: Workflow,
  tags: ['asn.1', 'asn1', 'der', 'ber', 'pem', 'base64', 'hex', 'openssl asn1parse', 'pkcs', 'cms', 'oid'],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./Asn1Inspector')),
  messages: asn1Messages,
  references: [
    { label: 'ITU-T X.690 (DER)', url: 'https://www.itu.int/rec/T-REC-X.690' },
    { label: 'RFC 7468 (PEM)', url: 'https://www.rfc-editor.org/rfc/rfc7468' },
  ],
});

export const certificateGenerator = defineTool({
  id: 'csr-generator',
  category: ToolCategory.Security,
  icon: FilePlus2,
  tags: [
    'csr',
    'self-signed',
    'autoassinado',
    'openssl req',
    'generate certificate',
    'localhost',
    'san',
    'private key',
  ],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./CertificateGenerator')),
  messages: certificateGeneratorMessages,
  references: [
    { label: 'RFC 2986 (PKCS #10)', url: 'https://www.rfc-editor.org/rfc/rfc2986' },
    { label: 'RFC 5280 (X.509)', url: 'https://www.rfc-editor.org/rfc/rfc5280' },
  ],
});

export const certificateTools = [
  certificateDecoder,
  csrDecoder,
  certificateChain,
  keyMatcher,
  certificateGenerator,
  asn1Inspector,
] as const;
