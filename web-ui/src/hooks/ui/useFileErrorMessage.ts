import { useTranslation } from 'react-i18next';

import { formatBytes, type FileFailure } from '_utils/file';

/** Translated message for a failed file read. `limit` is the size cap in bytes. */
export function useFileErrorMessage(): (reason: FileFailure, limit: number) => string {
  const { t } = useTranslation();

  return (reason, limit) => t(`file.${reason}`, { limit: formatBytes(limit) });
}
