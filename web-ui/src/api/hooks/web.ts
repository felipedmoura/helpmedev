import { useMutation } from '@tanstack/react-query';

import { inspectWeb } from '_api/fetchers/web';
import { routes } from '_api/routes';
import type { WebInspectReq } from '_types/api/web';

export function useWebInspect() {
  const mutationKey = routes.tools.web.inspect;

  return useMutation({
    mutationKey,
    mutationFn: (payload: WebInspectReq) => inspectWeb(mutationKey, payload),
  });
}
