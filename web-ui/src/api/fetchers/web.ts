import { request } from '_api/client';
import type { SiteFilesReq, WebInspectReq } from '_types/api/web';
import type { Res } from '_types/laravel';
import type { SiteFilesResult, WebInspectResult } from '_models/Web';
import type { Mutator } from '_types/swr';

export const inspectWeb: Mutator<WebInspectResult, WebInspectReq> = async (key, payload) => {
  const response = await request<Res<WebInspectResult>>(key, { method: 'POST', body: payload });

  return response.data;
};

export const readSiteFiles: Mutator<SiteFilesResult, SiteFilesReq> = async (key, payload) => {
  const response = await request<Res<SiteFilesResult>>(key, { method: 'POST', body: payload });

  return response.data;
};
