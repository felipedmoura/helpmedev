import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { Container } from '_layout/page';
import { LoadingState } from '_layout/states';

// The assistant carries the agent tools and the Anthropic SDK, so it loads in its own chunk.
const AssistantPage = lazy(async () => ({
  default: (await import('_features/Assistant/AssistantPage')).AssistantPage,
}));

export function AssistantRoute() {
  const { t } = useTranslation();

  return (
    <Suspense
      fallback={
        <Container className="py-8">
          <LoadingState label={t('tool.loading')} />
        </Container>
      }
    >
      <AssistantPage />
    </Suspense>
  );
}
