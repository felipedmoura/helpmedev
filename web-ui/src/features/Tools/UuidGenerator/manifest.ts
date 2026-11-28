import { lazy } from 'react';
import { Fingerprint } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';

export const uuidGenerator = defineTool({
  id: 'uuid-generator',
  category: ToolCategory.Generators,
  icon: Fingerprint,
  tags: ['uuid', 'guid', 'v4', 'v7', 'random', 'identifier', 'rfc9562'],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./UuidGenerator')),
  messages: { en, pt, es, fr },
  references: [{ label: 'RFC 9562', url: 'https://www.rfc-editor.org/rfc/rfc9562' }],
});
