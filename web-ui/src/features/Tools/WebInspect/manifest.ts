import { lazy } from 'react';
import { Waypoints } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import { webInspectMessages } from './messages';

/** Browsers cannot read cross-origin headers or certificates, so the server fetches the URL (SSRF-guarded in netkit). */
export const webInspect = defineTool({
  id: 'http-inspector',
  category: ToolCategory.Network,
  icon: Waypoints,
  tags: [
    'http',
    'headers',
    'redirect',
    'redirects',
    'tls',
    'ssl',
    'certificate',
    'certificado',
    'hsts',
    'security headers',
    'curl -I',
    'status',
  ],
  processing: ToolProcessing.Server,
  component: lazy(() => import('./WebInspect')),
  messages: webInspectMessages,
  references: [
    { label: 'RFC 9110 (HTTP)', url: 'https://www.rfc-editor.org/rfc/rfc9110' },
    { label: 'RFC 5280 (X.509)', url: 'https://www.rfc-editor.org/rfc/rfc5280' },
    { label: 'MDN · HTTP headers', url: 'https://developer.mozilla.org/docs/Web/HTTP/Headers' },
  ],
});
