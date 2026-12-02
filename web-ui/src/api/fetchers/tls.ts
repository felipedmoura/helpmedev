import { request } from '_api/client';
import type { TlsCheckReq } from '_types/api/tls';
import type { Res } from '_types/laravel';
import type { TlsCheckResult } from '_models/Tls';
import type { Mutator } from '_types/swr';

export const checkTls: Mutator<TlsCheckResult, TlsCheckReq> = async (key, payload) => {
  const response = await request<Res<TlsCheckResult>>(key, { method: 'POST', body: payload });

  return response.data;
};
