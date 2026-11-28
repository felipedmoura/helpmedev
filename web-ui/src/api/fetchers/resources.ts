import { request } from '_api/client';
import type { ResourceSection } from '_enums/ExternalResource/ResourceSection';
import type { ResourceSearchReq } from '_types/api/resources';
import type { Paginator, Res } from '_types/laravel';
import type { ExternalResource, ResourceFacets } from '_models/ExternalResource';

export const RESOURCES_PER_PAGE = 24;

export function searchResources(
  route: readonly string[],
  params: ResourceSearchReq,
  page: number,
  signal: AbortSignal,
): Promise<Paginator<ExternalResource>> {
  return request<Paginator<ExternalResource>>(route, {
    signal,
    query: { ...params, page, per_page: RESOURCES_PER_PAGE },
  });
}

export async function findResourceFacets(
  route: readonly string[],
  section: ResourceSection,
  signal: AbortSignal,
): Promise<ResourceFacets> {
  const response = await request<Res<ResourceFacets>>(route, { signal, query: { section } });

  return response.data;
}
