import { lazy } from 'react';
import { Regex } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';

export const regexTester = defineTool({
  id: 'regex-tester',
  category: ToolCategory.Text,
  icon: Regex,
  tags: ['regex', 'regexp', 'regular expression', 'match', 'replace', 'pattern', 'capture group'],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./RegexTester')),
  messages: { en, pt, es, fr },
  references: [
    {
      label: 'MDN · Regular expressions',
      url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions',
    },
  ],
});
