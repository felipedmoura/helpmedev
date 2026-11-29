import { request } from '_api/client';
import type { DnsLookupReq, DnsReverseReq } from '_types/api/dns';
import type { Res } from '_types/laravel';
import type { DnsLookupResult, DnsReverseResult } from '_models/Dns';
import type { Mutator } from '_types/swr';

export const lookupDns: Mutator<DnsLookupResult, DnsLookupReq> = async (key, payload) => {
  const response = await request<Res<DnsLookupResult>>(key, { method: 'POST', body: payload });

  return response.data;
};

export const reverseDns: Mutator<DnsReverseResult, DnsReverseReq> = async (key, payload) => {
  const response = await request<Res<DnsReverseResult>>(key, { method: 'POST', body: payload });

  return response.data;
};
