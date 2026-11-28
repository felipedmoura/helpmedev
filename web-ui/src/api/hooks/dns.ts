import { useMutation } from '@tanstack/react-query';

import { lookupDns } from '_api/fetchers/dns';
import { routes } from '_api/routes';
import type { DnsLookupReq } from '_types/api/dns';

export function useDnsLookup() {
  const mutationKey = routes.tools.dns.lookup;

  return useMutation({
    mutationKey,
    mutationFn: (payload: DnsLookupReq) => lookupDns(mutationKey, payload),
  });
}
