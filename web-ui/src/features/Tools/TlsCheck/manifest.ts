import { lazy } from 'react';
import { LockKeyhole } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import { tlsCheckMessages } from './messages';

/** Browsers cannot open raw TLS connections, so the server connects (SSRF-guarded in netkit) and returns the chain. */
export const tlsCheck = defineTool({
  id: 'tls-check',
  category: ToolCategory.Network,
  icon: LockKeyhole,
  tags: [
    'tls',
    'ssl',
    'certificate',
    'certificado',
    'https',
    'expiry',
    'validade',
    'chain',
    'cadeia',
    'tls 1.3',
    'protocols',
    'cipher',
    'ocsp',
    'openssl s_client',
    'ssllabs',
    'smtps',
    'imaps',
  ],
  processing: ToolProcessing.Server,
  component: lazy(() => import('./TlsCheck')),
  messages: tlsCheckMessages,
  references: [
    { label: 'RFC 8446 (TLS 1.3)', url: 'https://www.rfc-editor.org/rfc/rfc8446' },
    { label: 'RFC 8996 (Deprecating TLS 1.0 and 1.1)', url: 'https://www.rfc-editor.org/rfc/rfc8996' },
    { label: 'RFC 5280 (X.509)', url: 'https://www.rfc-editor.org/rfc/rfc5280' },
  ],
});
