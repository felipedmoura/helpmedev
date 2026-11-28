import { request } from '_api/client';
import { HttpStatus } from '_enums/HttpStatus';
import type { Res } from '_types/laravel';
import type { HealthReport } from '_models/Health';
import type { ApiInfo } from '_models/Meta';
import type { Finder } from '_types/swr';

export const findApiInfo: Finder<ApiInfo> = async ({ queryKey, signal }) => {
  const response = await request<Res<ApiInfo>>(queryKey, { signal });

  return response.data;
};

export const findHealth: Finder<HealthReport> = async ({ queryKey, signal }) => {
  const response = await request<Res<HealthReport>>(queryKey, {
    signal,
    acceptStatuses: [HttpStatus.ServiceUnavailable],
  });

  return response.data;
};
