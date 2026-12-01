import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import {
  findContentTechnology,
  findContentTopics,
  listContentSources,
  listTechnologies,
  searchContent,
} from '_api/fetchers/content';
import { routes } from '_api/routes';
import type { ContentSearchReq } from '_types/api/content';

/** The API caches these for a minute; there is no point asking the same question more often. */
const STALE_MS = 60_000;

/** Paginated feed ("load more"). The language is part of the key because labels follow Accept-Language. */
export function useContentSearch(params: ContentSearchReq, enabled = true) {
  const { i18n } = useTranslation();
  const route = routes.content.search;

  return useInfiniteQuery({
    queryKey: [...route, params, i18n.resolvedLanguage] as const,
    queryFn: ({ pageParam, signal }) => searchContent(route, params, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
    staleTime: STALE_MS,
    enabled,
  });
}

export function useContentTopics() {
  const route = routes.content.topics;

  return useQuery({
    queryKey: route,
    queryFn: ({ signal }) => findContentTopics(route, signal),
    staleTime: STALE_MS,
  });
}

/** The taxonomy changes with deploys, not between visits. */
export function useTechnologies() {
  const route = routes.content.technologies;

  return useQuery({
    queryKey: route,
    queryFn: ({ signal }) => listTechnologies(route, signal),
    staleTime: 10 * STALE_MS,
  });
}

export function useContentTechnology(id: string | undefined) {
  const route = routes.content.technology(id ?? '');

  return useQuery({
    queryKey: route,
    queryFn: ({ signal }) => findContentTechnology(route, signal),
    staleTime: STALE_MS,
    enabled: id !== undefined,
    retry: false,
  });
}

/** `enabled` lets the sources list load only when a person opens it. */
export function useContentSources(enabled: boolean) {
  const route = routes.content.sources;

  return useQuery({
    queryKey: route,
    queryFn: ({ signal }) => listContentSources(route, signal),
    staleTime: STALE_MS,
    enabled,
  });
}
