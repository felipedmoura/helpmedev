import { lazy } from 'react';
import { CalendarClock } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';

export const timestampConverter = defineTool({
  id: 'timestamp-converter',
  category: ToolCategory.Converters,
  icon: CalendarClock,
  tags: ['timestamp', 'unix', 'epoch', 'date', 'time', 'iso 8601', 'utc', 'timezone'],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./TimestampConverter')),
  messages: { en, pt, es, fr },
  references: [
    { label: 'RFC 3339', url: 'https://www.rfc-editor.org/rfc/rfc3339' },
    { label: 'ISO 8601', url: 'https://www.iso.org/iso-8601-date-and-time-format.html' },
  ],
});
