import { lazy } from 'react';
import { FileSearch } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import { siteFilesMessages } from './messages';

/** Browsers cannot read another origin's files (CORS), so the server fetches a fixed list of paths (SSRF-guarded in netkit). */
export const siteFiles = defineTool({
  id: 'site-files',
  category: ToolCategory.Network,
  icon: FileSearch,
  tags: [
    'robots.txt',
    'sitemap',
    'sitemap.xml',
    'security.txt',
    'llms.txt',
    'seo',
    'meta tags',
    'open graph',
    'title',
    'description',
    'canonical',
    'hreflang',
    'json-ld',
    'crawler',
    'site audit',
  ],
  processing: ToolProcessing.Server,
  component: lazy(() => import('./SiteFiles')),
  messages: siteFilesMessages,
  references: [
    { label: 'RFC 9309 (robots.txt)', url: 'https://www.rfc-editor.org/rfc/rfc9309' },
    { label: 'RFC 9116 (security.txt)', url: 'https://www.rfc-editor.org/rfc/rfc9116' },
    { label: 'sitemaps.org protocol', url: 'https://www.sitemaps.org/protocol.html' },
    { label: 'Open Graph protocol', url: 'https://ogp.me/' },
  ],
});
