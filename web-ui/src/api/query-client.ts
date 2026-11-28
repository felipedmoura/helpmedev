import { QueryClient } from '@tanstack/react-query';

import { ApiError } from '_api/client';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        // Client errors will not fix themselves; only retry transient failures once.
        retry: (failureCount, error) => !(error instanceof ApiError && error.status < 500) && failureCount < 1,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
