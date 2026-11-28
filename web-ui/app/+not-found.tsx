import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { homePath } from '_hooks/app/links';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { MessageState } from '_layout/states';

export function NotFound() {
  const { t } = useTranslation();

  useDocumentTitle(t('errors.notFoundTitle'));

  return (
    <div className="py-16">
      <MessageState
        code="404"
        title={t('errors.notFoundTitle')}
        body={t('errors.notFoundBody')}
        action={
          <Link to={homePath} className="text-accent-ink font-mono text-sm underline underline-offset-4">
            {t('actions.backHome')}
          </Link>
        }
      />
    </div>
  );
}
