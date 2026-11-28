import { Cloud, HardDrive } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { Badge } from '_ui';

export function ProcessingBadge({ processing, className }: { processing: ToolProcessing; className?: string }) {
  const { t } = useTranslation();
  const Icon = processing === ToolProcessing.Client ? HardDrive : Cloud;

  return (
    <Badge
      tone={processing === ToolProcessing.Client ? 'ok' : 'accent'}
      title={t(`processing.${processing}.description`)}
      className={className}
    >
      <Icon aria-hidden className="size-3" />
      {t(`processing.${processing}.label`)}
    </Badge>
  );
}
