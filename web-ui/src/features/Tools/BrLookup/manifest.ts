import { lazy } from 'react';
import { Building2, MapPinned } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import { cepLookupMessages, cnpjLookupMessages } from './messages';

/** Public records come from BrasilAPI through the API and netkit (ADR 0021). */
export const cepLookup = defineTool({
  id: 'cep-lookup',
  category: ToolCategory.Validators,
  icon: MapPinned,
  tags: [
    'cep',
    'endereco',
    'endereço',
    'address',
    'postal code',
    'zip',
    'correios',
    'logradouro',
    'brasilapi',
    'viacep',
  ],
  processing: ToolProcessing.Server,
  component: lazy(() => import('./CepLookup')),
  messages: cepLookupMessages,
  references: [{ label: 'BrasilAPI', url: 'https://brasilapi.com.br/docs#tag/CEP-V2' }],
});

export const cnpjLookup = defineTool({
  id: 'cnpj-lookup',
  category: ToolCategory.Validators,
  icon: Building2,
  tags: [
    'cnpj',
    'empresa',
    'company',
    'receita federal',
    'razao social',
    'razão social',
    'cnae',
    'qsa',
    'socios',
    'simples',
    'mei',
    'brasilapi',
  ],
  processing: ToolProcessing.Server,
  component: lazy(() => import('./CnpjLookup')),
  messages: cnpjLookupMessages,
  references: [{ label: 'BrasilAPI', url: 'https://brasilapi.com.br/docs#tag/CNPJ' }],
});
