import { useTranslation } from 'react-i18next';

import { useApiHealth, useApiInfo } from '_api/hooks/meta';
import { HealthStatus } from '_enums/Health/HealthStatus';
import { cx } from '_utils/cx';

const dotTone: Record<HealthStatus | 'unreachable', string> = {
  [HealthStatus.Up]: 'bg-ok',
  [HealthStatus.Degraded]: 'bg-warn',
  [HealthStatus.Down]: 'bg-danger',
  [HealthStatus.Unknown]: 'bg-line',
  unreachable: 'bg-danger',
};

/** Live API indicator; also proves the frontend ↔ API integration at a glance. */
export function ApiStatus() {
  const { t } = useTranslation();
  const health = useApiHealth();
  const info = useApiInfo();

  const status = health.isError ? 'unreachable' : (health.data?.status ?? HealthStatus.Unknown);

  return (
    <div className="text-ink-muted flex items-center gap-2 font-mono text-xs" aria-live="polite">
      <span className="sr-only">{t('status.label')}:</span>
      <span
        aria-hidden
        className={cx('size-2 rounded-full', dotTone[status], status === HealthStatus.Up && 'animate-pulse')}
      />
      <span>{t(`status.${status}`)}</span>
      {info.data && (
        <span className="border-line border-l pl-2">
          {t('status.version', { apiVersion: info.data.api_version, version: info.data.version })}
        </span>
      )}
    </div>
  );
}
