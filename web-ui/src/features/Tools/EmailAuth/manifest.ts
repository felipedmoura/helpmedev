import { lazy } from 'react';
import { MailCheck } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import { emailAuthMessages } from './messages';

/** Reads public DNS TXT records through the DNS API, then interprets them in the browser. */
export const emailAuth = defineTool({
  id: 'email-auth-check',
  category: ToolCategory.Network,
  icon: MailCheck,
  tags: ['spf', 'dkim', 'dmarc', 'email', 'deliverability', 'spoofing', 'mx', 'txt', 'autenticacao'],
  processing: ToolProcessing.Server,
  component: lazy(() => import('./EmailAuth')),
  messages: emailAuthMessages,
  references: [
    { label: 'RFC 7208 (SPF)', url: 'https://www.rfc-editor.org/rfc/rfc7208' },
    { label: 'RFC 6376 (DKIM)', url: 'https://www.rfc-editor.org/rfc/rfc6376' },
    { label: 'RFC 7489 (DMARC)', url: 'https://www.rfc-editor.org/rfc/rfc7489' },
  ],
});
