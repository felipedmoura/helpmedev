import { useMutation } from '@tanstack/react-query';

import { inspectWeb, readSiteFiles } from '_api/fetchers/web';
import { routes } from '_api/routes';
import type { SiteFilesReq, WebInspectReq } from '_types/api/web';

export function useWebInspect() {
  const mutationKey = routes.tools.web.inspect;

  return useMutation({
    mutationKey,
    mutationFn: (payload: WebInspectReq) => inspectWeb(mutationKey, payload),
  });
}

export function useSiteFiles() {
  const mutationKey = routes.tools.web.files;

  return useMutation({
    mutationKey,
    mutationFn: (payload: SiteFilesReq) => readSiteFiles(mutationKey, payload),
  });
}
