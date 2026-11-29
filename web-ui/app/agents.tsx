import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { Container } from '_layout/page';
import { LoadingState } from '_layout/states';

// The page carries the whole agent catalog (schemas and tool logic), so it loads in its own chunk.
const AgentsPage = lazy(async () => ({ default: (await import('_features/Agents/AgentsPage')).AgentsPage }));

export function AgentsRoute() {
  const { t } = useTranslation();

  return (
    <Suspense
      fallback={
        <Container className="py-8">
          <LoadingState label={t('tool.loading')} />
        </Container>
      }
    >
      <AgentsPage />
    </Suspense>
  );
}
