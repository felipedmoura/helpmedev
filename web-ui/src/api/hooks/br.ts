import { useMutation } from '@tanstack/react-query';

import { lookupCep, lookupCnpj } from '_api/fetchers/br';
import { routes } from '_api/routes';
import type { CepLookupReq, CnpjLookupReq } from '_types/api/br';

export function useCepLookup() {
  const mutationKey = routes.tools.br.cep;

  return useMutation({
    mutationKey,
    mutationFn: (payload: CepLookupReq) => lookupCep(mutationKey, payload),
  });
}

export function useCnpjLookup() {
  const mutationKey = routes.tools.br.cnpj;

  return useMutation({
    mutationKey,
    mutationFn: (payload: CnpjLookupReq) => lookupCnpj(mutationKey, payload),
  });
}
