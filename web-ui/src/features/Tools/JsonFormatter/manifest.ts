import { lazy } from 'react';
import { Braces } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';

export const jsonFormatter = defineTool({
  id: 'json-formatter',
  category: ToolCategory.Formatters,
  icon: Braces,
  tags: ['json', 'pretty print', 'beautify', 'minify', 'validate', 'lint'],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./JsonFormatter')),
  messages: { en, pt, es, fr },
  references: [{ label: 'RFC 8259', url: 'https://www.rfc-editor.org/rfc/rfc8259' }],
});
