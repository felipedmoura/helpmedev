import { request } from '_api/client';
import type { RoadmapVoteReq, RoadmapVoteRes } from '_types/api/roadmap';
import type { Res } from '_types/laravel';
import type { RoadmapItem } from '_models/Roadmap';

export async function findRoadmap(route: readonly string[], signal: AbortSignal): Promise<RoadmapItem[]> {
  const response = await request<Res<RoadmapItem[]>>(route, { signal });

  return response.data;
}

export async function setRoadmapVote(
  route: readonly string[],
  slug: string,
  vote: boolean,
  payload: RoadmapVoteReq,
): Promise<RoadmapVoteRes> {
  const response = await request<Res<RoadmapVoteRes>>([...route, slug, 'votes'], {
    method: vote ? 'POST' : 'DELETE',
    body: payload,
  });

  return response.data;
}
