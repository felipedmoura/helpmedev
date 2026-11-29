import { request } from '_api/client';
import type { CepLookupReq, CnpjLookupReq } from '_types/api/br';
import type { Res } from '_types/laravel';
import type { CepResult, CnpjResult } from '_models/Br';
import type { Mutator } from '_types/swr';

export const lookupCep: Mutator<CepResult, CepLookupReq> = async (key, payload) => {
  const response = await request<Res<CepResult>>(key, { method: 'POST', body: payload });

  return response.data;
};

export const lookupCnpj: Mutator<CnpjResult, CnpjLookupReq> = async (key, payload) => {
  const response = await request<Res<CnpjResult>>(key, { method: 'POST', body: payload });

  return response.data;
};
