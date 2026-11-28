import { lazy } from 'react';
import { KeyRound } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';

export const jwtDecoder = defineTool({
  id: 'jwt-decoder',
  category: ToolCategory.Security,
  icon: KeyRound,
  tags: ['jwt', 'jws', 'token', 'bearer', 'claims', 'oauth', 'rfc7519'],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./JwtDecoder')),
  messages: { en, pt, es, fr },
  references: [
    { label: 'RFC 7519 (JWT)', url: 'https://www.rfc-editor.org/rfc/rfc7519' },
    { label: 'RFC 7515 (JWS)', url: 'https://www.rfc-editor.org/rfc/rfc7515' },
  ],
});
