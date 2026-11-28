import { lazy } from 'react';
import { Globe } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';

/** Browsers cannot issue DNS queries, so this tool goes through the API and netkit. */
export const dnsLookup = defineTool({
  id: 'dns-lookup',
  category: ToolCategory.Network,
  icon: Globe,
  tags: ['dns', 'nslookup', 'dig', 'a', 'aaaa', 'cname', 'mx', 'ns', 'txt', 'domain'],
  processing: ToolProcessing.Server,
  component: lazy(() => import('./DnsLookup')),
  messages: { en, pt, es, fr },
  references: [
    { label: 'RFC 1035', url: 'https://www.rfc-editor.org/rfc/rfc1035' },
    { label: 'RFC 3596 (AAAA)', url: 'https://www.rfc-editor.org/rfc/rfc3596' },
  ],
});
