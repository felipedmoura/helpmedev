import { request } from '_api/client';
import type { DomainRdapReq } from '_types/api/domain';
import type { Res } from '_types/laravel';
import type { DomainRdapResult } from '_models/Domain';
import type { Mutator } from '_types/swr';

export const lookupRdap: Mutator<DomainRdapResult, DomainRdapReq> = async (key, payload) => {
  const response = await request<Res<DomainRdapResult>>(key, { method: 'POST', body: payload });

  return response.data;
};
