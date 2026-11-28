import { lazy } from 'react';
import { Binary } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';

export const base64Codec = defineTool({
  id: 'base64',
  category: ToolCategory.Encoders,
  icon: Binary,
  tags: ['base64', 'base64url', 'encode', 'decode', 'utf-8', 'rfc4648'],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./Base64Codec')),
  messages: { en, pt, es, fr },
  references: [{ label: 'RFC 4648', url: 'https://www.rfc-editor.org/rfc/rfc4648' }],
});
