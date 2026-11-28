import type { TFunction } from 'i18next';

import { ApiError, NetworkError } from '_api/client';
import { HttpStatus } from '_enums/HttpStatus';

/** Localized, user-facing description of a failed API call. */
export function describeApiError(error: unknown, t: TFunction): string {
  if (error instanceof NetworkError) {
    return t('errors.network');
  }
  if (error instanceof ApiError) {
    if (error.status === HttpStatus.TooManyRequests) {
      return t('errors.rateLimited');
    }
    if (error.status === HttpStatus.ServiceUnavailable) {
      return t('errors.unavailable');
    }
    // Other API messages are already localized via Accept-Language.
    return error.body?.message ?? t('errors.generic');
  }

  return t('errors.generic');
}
