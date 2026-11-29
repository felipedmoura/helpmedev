import { lazy } from 'react';
import { ArrowLeftRight } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import { reverseDnsMessages } from './messages';

/** Browsers cannot issue DNS queries, so reverse lookups go through the API and netkit like the DNS tool. */
export const reverseDns = defineTool({
  id: 'reverse-dns',
  category: ToolCategory.Network,
  icon: ArrowLeftRight,
  tags: ['ptr', 'reverse dns', 'rdns', 'dns reverso', 'ip', 'fcrdns', 'mail', 'dig -x', 'nslookup'],
  processing: ToolProcessing.Server,
  component: lazy(() => import('./ReverseDns')),
  messages: reverseDnsMessages,
  references: [
    { label: 'RFC 1035 (PTR)', url: 'https://www.rfc-editor.org/rfc/rfc1035' },
    { label: 'RFC 5782 (DNS blacklists)', url: 'https://www.rfc-editor.org/rfc/rfc5782' },
  ],
});
