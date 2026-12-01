import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { rankTools, searchTools } from '_features/Catalog/search';
import { semanticEngine } from '_features/Search/semantic/engine';
import { useSemanticRanking } from '_features/Search/semantic/useSemanticRanking';
import { useSemanticState } from '_features/Search/semantic/useSemanticEngine';
import { tools } from '_features/Tools/registry';
import { toolNamespace } from '_features/Tools/types';
import { semanticSearchAvailable } from '_config';
import { useSearchSettings } from '_state/useSearchSettings';

export function useToolSearch(query: string) {
  // `t` changes identity when the language changes, re-running the search.
  const { t, i18n } = useTranslation();
  const { settings } = useSearchSettings();
  const semantic = useSemanticState();
  const wanted = semanticSearchAvailable && settings.semantic;

  // The model only starts when the person turned semantic search on, and stops when they turn it off.
  useEffect(() => {
    if (wanted) {
      semanticEngine.start();
    } else {
      semanticEngine.stop();
    }
  }, [wanted]);

  const describe = useMemo(
    () => (tool: (typeof tools)[number]) => ({
      name: t('name', { ns: toolNamespace(tool.id) }),
      description: t('description', { ns: toolNamespace(tool.id) }),
      category: t(`categories.${tool.category}.name`),
    }),
    [t],
  );

  const keywordResults = useMemo(() => searchTools(tools, query, describe), [query, describe]);
  const fusing = wanted && semantic.status === 'ready';
  // The keyword leg of the fusion is the BM25 ranking, as in the benchmark (ADR 0026). Only computed when it is used:
  // without the model, each keystroke would rank the whole catalog twice for nothing.
  const relevanceIds = useMemo(
    () => (fusing && query.trim() ? rankTools(tools, query, describe).map((tool) => tool.id) : []),
    [fusing, query, describe],
  );
  const ranking = useSemanticRanking(query, i18n.language, fusing, relevanceIds);

  return useMemo(() => {
    if (!ranking) {
      return keywordResults;
    }

    const byId = new Map(tools.map((tool) => [tool.id, tool]));

    return ranking.ids.flatMap((id) => byId.get(id) ?? []);
  }, [ranking, keywordResults]);
}
