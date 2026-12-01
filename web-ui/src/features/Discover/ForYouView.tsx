import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useContentSearch } from '_api/hooks/content';
import { ContentSort } from '_enums/Content/ContentSort';
import { LoadingState, MessageState } from '_layout/states';
import { usePersonalization } from '_state/usePersonalization';
import { Button, Text } from '_ui';
import { describeApiError } from '_utils/api-errors';

import { FeedItem } from './FeedItem';
import { InterestsPanel } from './InterestsPanel';
import { rankForYou } from './recommend';

/** The last two weeks, fetched once and ordered here: what you like is never sent to the server to be ranked. */
const WINDOW = '14d';
const FETCHED = 100;

export function ForYouView() {
  const { t } = useTranslation();
  const personalization = usePersonalization();
  const [now] = useState(() => Date.now());
  const feed = useContentSearch({ since: WINDOW, sort: ContentSort.Top, per_page: FETCHED }, personalization.enabled);

  if (!personalization.enabled) {
    return (
      <MessageState
        title={t('personalization.off.title')}
        body={t('personalization.off.body')}
        action={
          <Button
            onClick={() => {
              personalization.setEnabled(true);
            }}
          >
            {t('personalization.off.action')}
          </Button>
        }
      />
    );
  }

  const items = feed.data?.pages.flatMap((page) => page.data) ?? [];
  const ranked = rankForYou(items, personalization.interests, now);

  return (
    <div className="flex flex-col gap-5">
      <InterestsPanel />
      <Text muted className="max-w-3xl text-sm">
        {t('personalization.intro')}
      </Text>

      {feed.isPending ? (
        <LoadingState label={t('discover.loading')} />
      ) : feed.isError ? (
        <MessageState
          title={t('errors.title')}
          body={describeApiError(feed.error, t)}
          action={<Button onClick={() => void feed.refetch()}>{t('actions.retry')}</Button>}
        />
      ) : ranked.length === 0 ? (
        <MessageState title={t('discover.collectingTitle')} body={t('discover.collectingBody')} />
      ) : (
        <ul>
          {ranked.map(({ item, reasons }) => (
            <FeedItem
              key={item.id}
              item={item}
              now={new Date(now)}
              activeTopics={[]}
              onTopic={() => undefined}
              reasons={reasons}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
