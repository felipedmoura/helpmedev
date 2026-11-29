import { request } from '_api/client';
import type { WebInspectReq } from '_types/api/web';
import type { Res } from '_types/laravel';
import type { WebInspectResult } from '_models/Web';
import type { Mutator } from '_types/swr';

export const inspectWeb: Mutator<WebInspectResult, WebInspectReq> = async (key, payload) => {
  const response = await request<Res<WebInspectResult>>(key, { method: 'POST', body: payload });

  return response.data;
};
