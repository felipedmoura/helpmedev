import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { findResourceFacets, searchResources } from '_api/fetchers/resources';
import { routes } from '_api/routes';
import type { ResourceSection } from '_enums/ExternalResource/ResourceSection';
import type { ResourceSearchReq } from '_types/api/resources';

/** Catalog content rarely changes; it is synced on deploy. */
const STALE_MS = 5 * 60_000;

/**
 * Paginated search ("load more"). The language is part of the key because
 * descriptions are localized by the API.
 */
export function useResourceSearch(params: ResourceSearchReq, enabled = true) {
  const { i18n } = useTranslation();
  const route = routes.resources.search;

  return useInfiniteQuery({
    queryKey: [...route, params, i18n.resolvedLanguage] as const,
    queryFn: ({ pageParam, signal }) => searchResources(route, params, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
    staleTime: STALE_MS,
    enabled,
  });
}

export function useResourceFacets(section: ResourceSection) {
  const route = routes.resources.facets;

  return useQuery({
    queryKey: [...route, section] as const,
    queryFn: ({ signal }) => findResourceFacets(route, section, signal),
    staleTime: STALE_MS,
  });
}
