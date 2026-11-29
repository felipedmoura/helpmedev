import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { findRoadmap, setRoadmapVote } from '_api/fetchers/roadmap';
import { routes } from '_api/routes';
import type { RoadmapItem } from '_models/Roadmap';

/** The board changes on deploy and when people vote; a short stale time keeps counts fresh without hammering the API. */
const STALE_MS = 60_000;

export function useRoadmap() {
  const { i18n } = useTranslation();
  const route = routes.roadmap.board;

  return useQuery({
    queryKey: [...route, i18n.resolvedLanguage] as const,
    queryFn: ({ signal }) => findRoadmap(route, signal),
    staleTime: STALE_MS,
  });
}

interface VoteVariables {
  slug: string;
  vote: boolean;
  voter: string;
}

/**
 * Adds or removes a vote. The count updates immediately and is replaced by the server's number (or rolled back on error).
 */
export function useRoadmapVote() {
  const client = useQueryClient();
  const { i18n } = useTranslation();
  const key = [...routes.roadmap.board, i18n.resolvedLanguage] as const;

  return useMutation({
    mutationKey: routes.roadmap.board,
    mutationFn: ({ slug, vote, voter }: VoteVariables) => setRoadmapVote(routes.roadmap.board, slug, vote, { voter }),
    onMutate: async ({ slug, vote }) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<RoadmapItem[]>(key);

      client.setQueryData<RoadmapItem[]>(key, (items) =>
        items?.map((item) =>
          item.slug === slug ? { ...item, votes: Math.max(0, item.votes + (vote ? 1 : -1)) } : item,
        ),
      );

      return { previous };
    },
    onError: (_error, _variables, context) => {
      client.setQueryData(key, context?.previous);
    },
    onSuccess: ({ votes }, { slug }) => {
      client.setQueryData<RoadmapItem[]>(key, (items) =>
        items?.map((item) => (item.slug === slug ? { ...item, votes } : item)),
      );
    },
  });
}
