import { ToolCard } from '_features/Catalog/ToolCard';
import type { ToolManifest } from '_features/Tools/types';

export function ToolGrid({ tools, label }: { tools: readonly ToolManifest[]; label?: string }) {
  return (
    <ul aria-label={label} className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {tools.map((tool, index) => (
        <ToolCard key={tool.id} tool={tool} index={index} />
      ))}
    </ul>
  );
}
