import { useQuery } from '@tanstack/react-query';

import { findApiInfo, findHealth } from '_api/fetchers/meta';
import { routes } from '_api/routes';
import { healthPollMs } from '_config';

export function useApiInfo() {
  return useQuery({
    queryKey: routes.meta.show,
    queryFn: findApiInfo,
    staleTime: Infinity,
  });
}

export function useApiHealth() {
  return useQuery({
    queryKey: routes.meta.health,
    queryFn: findHealth,
    refetchInterval: healthPollMs,
    retry: false,
  });
}
