import { lazy } from 'react';
import { Link2 } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';

export const urlCodec = defineTool({
  id: 'url-encoder',
  category: ToolCategory.Encoders,
  icon: Link2,
  tags: ['url', 'uri', 'percent-encoding', 'urlencode', 'query string', 'rfc3986'],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./UrlCodec')),
  messages: { en, pt, es, fr },
  references: [{ label: 'RFC 3986', url: 'https://www.rfc-editor.org/rfc/rfc3986' }],
});
