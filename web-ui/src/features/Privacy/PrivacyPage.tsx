import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { Container } from '_layout/page';
import { useHistory } from '_state/useHistory';
import { usePersonalization } from '_state/usePersonalization';
import { Alert, Button, Checkbox, Eyebrow, Heading, Text } from '_ui';

import { clearLocalData, localStorageKeys } from './privacy-data';

export function PrivacyPage() {
  const { t } = useTranslation();
  const [cleared, setCleared] = useState(false);
  const history = useHistory();
  const personalization = usePersonalization();
  const [profileReset, setProfileReset] = useState(false);

  useDocumentTitle(t('privacy.title'));

  return (
    <Container className="flex flex-col gap-8 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <Eyebrow>{t('privacy.eyebrow')}</Eyebrow>
        <Heading level={1}>{t('privacy.title')}</Heading>
        <Text muted className="max-w-2xl">
          {t('privacy.summary')}
        </Text>
      </header>

      <section aria-labelledby="privacy-local" className="flex max-w-3xl flex-col gap-3">
        <Heading level={2} id="privacy-local">
          {t('privacy.localTitle')}
        </Heading>
        <Text>{t('privacy.localBody')}</Text>
        <ul className="bg-paper-raised divide-line divide-y rounded-md">
          {localStorageKeys.map(({ key, purpose }) => (
            <li key={key} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-4">
              <code className="font-mono text-xs sm:w-56">{key}</code>
              <span className="text-ink-muted text-sm">{t(`privacy.keys.${purpose}`)}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => {
              clearLocalData();
              setCleared(true);
            }}
          >
            <Trash2 aria-hidden className="size-4" />
            {t('privacy.clear')}
          </Button>
          <span aria-live="polite" className="text-ok text-sm">
            {cleared && t('privacy.cleared')}
          </span>
        </div>
      </section>

      <section aria-labelledby="privacy-history" className="flex max-w-3xl flex-col gap-3">
        <Heading level={2} id="privacy-history">
          {t('privacy.historyTitle')}
        </Heading>
        <Checkbox
          label={t('privacy.historyToggle')}
          checked={history.enabled}
          onChange={(event) => {
            history.setEnabled(event.target.checked);
          }}
        />
        <Text muted className="text-sm">
          {history.enabled ? t('privacy.historyOn') : t('privacy.historyOff')}
        </Text>
      </section>

      <section aria-labelledby="privacy-personalization" className="flex max-w-3xl flex-col gap-3">
        <Heading level={2} id="privacy-personalization">
          {t('privacy.personalization.title')}
        </Heading>
        <Text>{t('privacy.personalization.body')}</Text>
        <Checkbox
          label={t('privacy.personalization.toggle')}
          checked={personalization.enabled}
          onChange={(event) => {
            personalization.setEnabled(event.target.checked);
          }}
        />
        <Text muted className="text-sm">
          {t('privacy.personalization.events', { count: personalization.events.length })}
        </Text>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => {
              personalization.reset();
              setProfileReset(true);
            }}
          >
            {t('personalization.panel.reset')}
          </Button>
          <span aria-live="polite" className="text-ok text-sm">
            {profileReset && t('personalization.panel.resetDone')}
          </span>
        </div>
      </section>

      <section aria-labelledby="privacy-server" className="flex max-w-3xl flex-col gap-3">
        <Heading level={2} id="privacy-server">
          {t('privacy.serverTitle')}
        </Heading>
        <Text>{t('privacy.serverBody')}</Text>
      </section>

      <section aria-labelledby="privacy-search" className="flex max-w-3xl flex-col gap-3">
        <Heading level={2} id="privacy-search">
          {t('privacy.searchTitle')}
        </Heading>
        <Text>{t('privacy.searchBody')}</Text>
      </section>

      <section aria-labelledby="privacy-search-more" className="flex max-w-3xl flex-col gap-3">
        <Heading level={2} id="privacy-search-more">
          {t('privacy.searchMoreTitle')}
        </Heading>
        <Text>{t('privacy.searchMoreBody')}</Text>
      </section>

      <section aria-labelledby="privacy-ai" className="flex max-w-3xl flex-col gap-3">
        <Heading level={2} id="privacy-ai">
          {t('privacy.aiTitle')}
        </Heading>
        <Text>{t('privacy.aiBody')}</Text>
      </section>

      <section aria-labelledby="privacy-links" className="flex max-w-3xl flex-col gap-3">
        <Heading level={2} id="privacy-links">
          {t('privacy.linksTitle')}
        </Heading>
        <Text>{t('privacy.linksBody')}</Text>
      </section>

      <section aria-labelledby="privacy-verify" className="flex max-w-3xl flex-col gap-3">
        <Heading level={2} id="privacy-verify">
          {t('privacy.verifyTitle')}
        </Heading>
        <Text>{t('privacy.verifyBody')}</Text>
        <Alert>{t('privacy.noThirdParties')}</Alert>
      </section>
    </Container>
  );
}
