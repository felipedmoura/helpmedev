import { createContext, use } from 'react';
import { useTranslation } from 'react-i18next';

import { toolNamespace, type ToolManifest } from '_features/Tools/types';

export const ToolContext = createContext<ToolManifest | null>(null);

/** Translation function bound to the current tool's namespace. */
export function useToolTranslation() {
  const tool = use(ToolContext);

  if (!tool) {
    throw new Error('useToolTranslation must be used inside <ToolProvider>.');
  }

  return useTranslation(toolNamespace(tool.id));
}
