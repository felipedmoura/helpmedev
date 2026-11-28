import type { ReactNode } from 'react';

import { ToolContext } from '_features/Tools/tool-context';
import type { ToolManifest } from '_features/Tools/types';

export function ToolProvider({ tool, children }: { tool: ToolManifest; children: ReactNode }) {
  return <ToolContext value={tool}>{children}</ToolContext>;
}
