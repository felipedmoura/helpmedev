import { useParams } from 'react-router';

import { NotFound } from '_app/+not-found';
import { findTool } from '_features/Tools/registry';
import { ToolPage } from '_features/Tools/ToolPage/ToolPage';

export function ToolRoute() {
  const { toolId } = useParams();
  const tool = findTool(toolId);

  // Keyed by id so per-tool state resets when navigating between tools.
  return tool ? <ToolPage key={tool.id} tool={tool} /> : <NotFound />;
}
