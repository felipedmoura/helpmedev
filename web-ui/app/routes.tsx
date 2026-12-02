import type { RouteObject } from 'react-router';

import { NotFound } from '_app/+not-found';
import { RouteError } from '_app/_catch';
import { RootLayout } from '_app/_layout';
import { AgentsRoute } from '_app/agents';
import { AssistantRoute } from '_app/assistant';
import { BenchmarkRoute } from '_app/benchmark';
import { CommunityRoute } from '_app/community';
import { CategoryRoute } from '_app/categories/[categoryId]';
import { DiscoverRoute } from '_app/discover';
import { WorkbenchRoute } from '_app/workbench';
import { HomeRoute } from '_app/index';
import { LearnRoute } from '_app/learn';
import { PrivacyRoute } from '_app/privacy';
import { ResourcesRoute } from '_app/resources';
import { RoadmapRoute } from '_app/roadmap';
import { ToolsRoute } from '_app/tools';
import { ToolRoute } from '_app/tools/[toolId]';

/** Route table. Route modules stay thin; UI lives in src/features. */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomeRoute /> },
      { path: 'categories/:categoryId', element: <CategoryRoute /> },
      { path: 'tools', element: <ToolsRoute /> },
      { path: 'tools/:toolId', element: <ToolRoute /> },
      { path: 'resources', element: <ResourcesRoute /> },
      { path: 'discover', element: <DiscoverRoute /> },
      { path: 'workbench', element: <WorkbenchRoute /> },
      { path: 'community', element: <CommunityRoute /> },
      { path: 'privacy', element: <PrivacyRoute /> },
      { path: 'learn', element: <LearnRoute /> },
      { path: 'roadmap', element: <RoadmapRoute /> },
      { path: 'agents', element: <AgentsRoute /> },
      { path: 'assistant', element: <AssistantRoute /> },
      { path: 'benchmark', element: <BenchmarkRoute /> },
      { path: '*', element: <NotFound /> },
    ],
  },
];
