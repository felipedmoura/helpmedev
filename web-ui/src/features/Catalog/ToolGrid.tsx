import { ToolCard } from '_features/Catalog/ToolCard';
import type { ToolManifest } from '_features/Tools/types';
import { cx } from '_utils/cx';

export function ToolGrid({
  tools,
  label,
  columns = 3,
}: {
  tools: readonly ToolManifest[];
  label?: string;
  columns?: 2 | 3;
}) {
  return (
    <ul aria-label={label} className={cx('grid gap-4 sm:grid-cols-2', columns === 3 && 'lg:grid-cols-3')}>
      {tools.map((tool, index) => (
        <ToolCard key={tool.id} tool={tool} index={index} />
      ))}
    </ul>
  );
}
