import { useMutation } from '@tanstack/react-query';

import { lookupDns, reverseDns } from '_api/fetchers/dns';
import { routes } from '_api/routes';
import type { DnsLookupReq, DnsReverseReq } from '_types/api/dns';

export function useDnsLookup() {
  const mutationKey = routes.tools.dns.lookup;

  return useMutation({
    mutationKey,
    mutationFn: (payload: DnsLookupReq) => lookupDns(mutationKey, payload),
  });
}

export function useDnsReverse() {
  const mutationKey = routes.tools.dns.reverse;

  return useMutation({
    mutationKey,
    mutationFn: (payload: DnsReverseReq) => reverseDns(mutationKey, payload),
  });
}
