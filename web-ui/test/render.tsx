import { render } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { AppProviders } from '_app/providers';
import { routes } from '_app/routes';

/** Renders the full app (providers + routes) at `path`. */
export function renderApp(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

  return {
    router,
    ...render(
      <AppProviders queryClient={queryClient}>
        <RouterProvider router={router} />
      </AppProviders>,
    ),
  };
}

type Handler = (url: string, init: RequestInit | undefined) => { status: number; body: unknown } | undefined;

/** Stubs fetch for API calls; unmatched requests fail the test loudly. */
export function mockApi(handler: Handler) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const health = url.endsWith('/api/v1/health')
      ? { status: 200, body: { data: { status: 'up', dependencies: [] } } }
      : undefined;
    const info = url.endsWith('/api/v1')
      ? {
          status: 200,
          body: {
            data: {
              name: 'HelpMeDev',
              version: '0.1.0',
              api_version: 'v1',
              locale: 'en',
              locales: [],
              documentation_url: null,
            },
          },
        }
      : undefined;
    const response = handler(url, init) ?? health ?? info;

    if (!response) {
      throw new Error(`Unexpected request: ${url}`);
    }

    return new Response(JSON.stringify(response.body), {
      status: response.status,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  vi.stubGlobal('fetch', fetchMock);

  return fetchMock;
}
