import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { ProcessingBadge } from '_features/Catalog/ProcessingBadge';
import { toolNamespace, type ToolManifest } from '_features/Tools/types';
import { toolPath } from '_hooks/app/links';

/**
 * Catalog tile. Local is the default, so only tools that send data to the
 * server carry a marker here; the tool page always shows the full indicator.
 */
export function ToolCard({ tool, index }: { tool: ToolManifest; index: number }) {
  const { t } = useTranslation(toolNamespace(tool.id));
  const Icon = tool.icon;

  return (
    <li className="reveal" style={{ '--i': index } as CSSProperties}>
      <Link
        to={toolPath(tool.id)}
        className="group bg-paper-raised hover:bg-paper-sunken flex h-full items-start gap-3 rounded-md p-3.5 transition-colors"
      >
        <span className="bg-paper-sunken text-ink-muted group-hover:bg-paper-raised group-hover:text-accent-ink flex size-9 shrink-0 items-center justify-center rounded-sm transition-colors">
          <Icon aria-hidden className="size-4" />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-center gap-2 font-semibold tracking-tight">
            {t('name')}
            {tool.processing === ToolProcessing.Server && <ProcessingBadge processing={tool.processing} />}
          </span>
          <span className="text-ink-muted line-clamp-2 text-[13px] leading-snug">{t('description')}</span>
        </span>
      </Link>
    </li>
  );
}
