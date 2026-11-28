import type { CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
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
        className="group bg-paper-raised hover:bg-paper-sunken relative flex h-full items-start gap-3 rounded-md p-3.5 transition-[background-color,transform] duration-200 ease-(--ease-snap) hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99]"
      >
        <span className="bg-paper-sunken text-ink-muted group-hover:bg-paper-raised group-hover:text-accent-ink flex size-9 shrink-0 items-center justify-center rounded-sm transition-[background-color,color,transform] duration-200 group-hover:scale-110 group-hover:-rotate-6">
          <Icon aria-hidden className="size-4" />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-center gap-2 font-semibold tracking-tight">
            {t('name')}
            {tool.processing === ToolProcessing.Server && <ProcessingBadge processing={tool.processing} />}
          </span>
          <span className="text-ink-muted line-clamp-2 text-[13px] leading-snug">{t('description')}</span>
        </span>
        <ArrowUpRight
          aria-hidden
          className="text-accent-ink absolute top-3.5 right-3.5 size-4 -translate-x-1 translate-y-1 opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100"
        />
      </Link>
    </li>
  );
}
