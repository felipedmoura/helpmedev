import { Code } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { repositoryUrl } from '_config';
import { ApiStatus } from '_features/Common/ApiStatus';
import { Container } from '_layout/page';

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="border-line-strong mt-auto border-t-[1.5px]">
      <Container className="text-ink-muted flex flex-col gap-3 py-6 font-mono text-xs sm:flex-row sm:items-center sm:justify-between">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{t('footer.license')}</span>
          <span>{t('footer.privacy')}</span>
          {repositoryUrl && (
            <a
              href={repositoryUrl}
              rel="noopener noreferrer"
              className="hover:text-ink inline-flex items-center gap-1 underline underline-offset-4"
            >
              <Code aria-hidden className="size-3.5" />
              {t('footer.source')}
            </a>
          )}
        </p>
        <ApiStatus />
      </Container>
    </footer>
  );
}
