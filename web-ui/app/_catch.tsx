import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse, useRouteError } from 'react-router';

import { NotFound } from '_app/+not-found';
import { RootLayout } from '_app/_layout';
import { MessageState } from '_layout/states';
import { Button } from '_ui';

/** Route-level error element: keeps the shell (header/footer) around the error. */
export function RouteError() {
  const { t } = useTranslation();
  const error = useRouteError();

  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <RootLayout>
        <NotFound />
      </RootLayout>
    );
  }

  console.error(error);

  return (
    <RootLayout>
      <div className="py-16">
        <MessageState
          title={t('errors.title')}
          body={t('errors.body')}
          action={
            <Button
              onClick={() => {
                window.location.reload();
              }}
            >
              {t('actions.retry')}
            </Button>
          }
        />
      </div>
    </RootLayout>
  );
}
