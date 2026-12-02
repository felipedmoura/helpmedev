import { useMutation } from '@tanstack/react-query';

import { checkTls } from '_api/fetchers/tls';
import { routes } from '_api/routes';
import type { TlsCheckReq } from '_types/api/tls';

export function useTlsCheck() {
  const mutationKey = routes.tools.tls.check;

  return useMutation({
    mutationKey,
    mutationFn: (payload: TlsCheckReq) => checkTls(mutationKey, payload),
  });
}
