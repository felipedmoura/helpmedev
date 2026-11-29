import { useMutation } from '@tanstack/react-query';

import { lookupRdap } from '_api/fetchers/domain';
import { routes } from '_api/routes';
import type { DomainRdapReq } from '_types/api/domain';

export function useDomainRdap() {
  const mutationKey = routes.tools.domain.rdap;

  return useMutation({
    mutationKey,
    mutationFn: (payload: DomainRdapReq) => lookupRdap(mutationKey, payload),
  });
}
