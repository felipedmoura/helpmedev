import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { Container } from '_layout/page';
import { LoadingState } from '_layout/states';

const BenchmarkPage = lazy(async () => ({
  default: (await import('_features/Benchmark/BenchmarkPage')).BenchmarkPage,
}));

export function BenchmarkRoute() {
  const { t } = useTranslation();

  return (
    <Suspense
      fallback={
        <Container className="py-8">
          <LoadingState label={t('tool.loading')} />
        </Container>
      }
    >
      <BenchmarkPage />
    </Suspense>
  );
}
