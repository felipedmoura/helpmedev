import { lazy } from 'react';
import { Hash } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';

export const hashGenerator = defineTool({
  id: 'hash-generator',
  category: ToolCategory.Security,
  icon: Hash,
  tags: ['hash', 'digest', 'checksum', 'md5', 'sha1', 'sha256', 'sha512', 'hmac'],
  processing: ToolProcessing.Client,
  component: lazy(() => import('./HashGenerator')),
  messages: { en, pt, es, fr },
  references: [
    { label: 'FIPS 180-4 (SHA)', url: 'https://csrc.nist.gov/pubs/fips/180-4/upd1/final' },
    { label: 'RFC 2104 (HMAC)', url: 'https://www.rfc-editor.org/rfc/rfc2104' },
    { label: 'RFC 1321 (MD5)', url: 'https://www.rfc-editor.org/rfc/rfc1321' },
  ],
});
