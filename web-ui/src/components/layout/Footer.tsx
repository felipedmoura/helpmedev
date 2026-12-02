import { Code } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { repositoryUrl } from '_config';
import { ApiStatus } from '_features/Common/ApiStatus';
import { Container } from '_layout/page';

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="mt-auto">
      <Container className="text-ink-subtle flex flex-col gap-3 py-8 font-mono text-xs sm:flex-row sm:items-center sm:justify-between">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{t('footer.license')}</span>
          <span>{t('footer.privacy')}</span>
          <Link to="/privacy" className="hover:text-ink underline underline-offset-4">
            {t('footer.privacyLink')}
          </Link>
          <Link to="/community" className="hover:text-ink underline underline-offset-4">
            {t('footer.community')}
          </Link>
          <Link to="/roadmap" className="hover:text-ink underline underline-offset-4">
            {t('roadmap.name')}
          </Link>
          <Link to="/agents" className="hover:text-ink underline underline-offset-4">
            {t('agents.name')}
          </Link>
          <Link to="/benchmark" className="hover:text-ink underline underline-offset-4">
            {t('benchmark.name')}
          </Link>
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
