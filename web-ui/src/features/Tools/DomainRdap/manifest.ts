import { lazy } from 'react';
import { Fingerprint } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import { domainRdapMessages } from './messages';

/** Registry data comes from the TLD's RDAP server, so the lookup goes through the API (and netkit). */
export const domainRdap = defineTool({
  id: 'domain-rdap',
  category: ToolCategory.Network,
  icon: Fingerprint,
  tags: [
    'whois',
    'rdap',
    'domain',
    'dominio',
    'registrar',
    'registro.br',
    'expiry',
    'expiration',
    'nameservers',
    'dnssec',
    'owner',
  ],
  processing: ToolProcessing.Server,
  component: lazy(() => import('./DomainRdap')),
  messages: domainRdapMessages,
  references: [
    { label: 'RFC 9083 (RDAP JSON)', url: 'https://www.rfc-editor.org/rfc/rfc9083' },
    { label: 'RFC 9224 (RDAP bootstrap)', url: 'https://www.rfc-editor.org/rfc/rfc9224' },
  ],
});
