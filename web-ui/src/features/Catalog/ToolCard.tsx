import type { CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ProcessingBadge } from '_features/Catalog/ProcessingBadge';
import { toolNamespace, type ToolManifest } from '_features/Tools/types';
import { toolPath } from '_hooks/app/links';

/** Catalog entry styled as a labelled drawer tag. */
export function ToolCard({ tool, index }: { tool: ToolManifest; index: number }) {
  const { t } = useTranslation(toolNamespace(tool.id));
  const Icon = tool.icon;

  return (
    <li className="reveal" style={{ '--i': index } as CSSProperties}>
      <Link
        to={toolPath(tool.id)}
        className="group bg-paper-raised border-line-strong shadow-tag hover:shadow-tag-hover relative flex h-full flex-col gap-3 rounded-sm border-[1.5px] p-4 transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5"
      >
        <span
          aria-hidden
          className="bg-paper border-line-strong absolute top-4 right-4 size-2.5 rounded-full border-[1.5px]"
        />
        <span className="flex items-center gap-2.5">
          <span className="border-line-strong bg-paper group-hover:bg-accent group-hover:text-on-accent flex size-9 items-center justify-center rounded-sm border-[1.5px] transition-colors">
            <Icon aria-hidden className="size-4" />
          </span>
          <ProcessingBadge processing={tool.processing} />
        </span>
        <span className="flex flex-col gap-1">
          <span className="flex items-center gap-1 text-lg leading-tight font-bold tracking-tight">
            {t('name')}
            <ArrowUpRight aria-hidden className="text-ink-muted group-hover:text-accent-ink size-4 transition-colors" />
          </span>
          <span className="text-ink-muted text-sm leading-snug">{t('description')}</span>
        </span>
      </Link>
    </li>
  );
}
