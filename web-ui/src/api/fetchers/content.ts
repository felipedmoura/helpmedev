import { request } from '_api/client';
import type { ContentSearchReq } from '_types/api/content';
import type { Paginator, Res } from '_types/laravel';
import type { ContentItem, ContentSource, ContentTechnology, ContentTopics, TechnologySummary } from '_models/Content';

export const CONTENT_PER_PAGE = 20;

export function searchContent(
  route: readonly string[],
  params: ContentSearchReq,
  page: number,
  signal: AbortSignal,
): Promise<Paginator<ContentItem>> {
  return request<Paginator<ContentItem>>(route, {
    signal,
    query: { ...params, page, per_page: params.per_page ?? CONTENT_PER_PAGE },
  });
}

export async function findContentTopics(route: readonly string[], signal: AbortSignal): Promise<ContentTopics> {
  return (await request<Res<ContentTopics>>(route, { signal })).data;
}

export async function findContentTechnology(route: readonly string[], signal: AbortSignal): Promise<ContentTechnology> {
  return (await request<Res<ContentTechnology>>(route, { signal })).data;
}

export async function listTechnologies(route: readonly string[], signal: AbortSignal): Promise<TechnologySummary[]> {
  return (await request<Res<TechnologySummary[]>>(route, { signal })).data;
}

export async function listContentSources(route: readonly string[], signal: AbortSignal): Promise<ContentSource[]> {
  return (await request<Res<ContentSource[]>>(route, { signal })).data;
}
