import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { searchTools } from '_features/Catalog/search';
import { tools } from '_features/Tools/registry';
import { toolNamespace } from '_features/Tools/types';

export function useToolSearch(query: string) {
  // `t` changes identity when the language changes, re-running the search.
  const { t } = useTranslation();

  return useMemo(
    () =>
      searchTools(tools, query, (tool) => ({
        name: t('name', { ns: toolNamespace(tool.id) }),
        description: t('description', { ns: toolNamespace(tool.id) }),
        category: t(`categories.${tool.category}.name`),
      })),
    [query, t],
  );
}
