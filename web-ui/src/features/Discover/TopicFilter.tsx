import { TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useContentTopics } from '_api/hooks/content';
import type { ContentTopic } from '_enums/Content/ContentTopic';
import { Chip } from '_ui';

/** Topics that have content, with how much, and the ones rising above their usual pace marked. */
export function TopicFilter({
  active,
  onToggle,
  onClear,
}: {
  active: readonly ContentTopic[];
  onToggle: (topic: ContentTopic) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const topics = useContentTopics();

  if (!topics.data || topics.data.topics.length === 0) {
    return null;
  }

  return (
    <div role="group" aria-label={t('discover.topics.label')} className="flex flex-wrap gap-2">
      <Chip pressed={active.length === 0} onClick={onClear}>
        {t('discover.topics.all')}
      </Chip>
      {topics.data.topics.map((topic) => (
        <Chip
          key={topic.id}
          pressed={active.includes(topic.id)}
          onClick={() => {
            onToggle(topic.id);
          }}
        >
          {t(`content.topics.${topic.id}`)} <span className="opacity-70">{topic.count}</span>
          {topic.trending && (
            <>
              <TrendingUp aria-hidden className="text-accent-ink size-3.5" />
              <span className="sr-only">({t('discover.topics.rising')})</span>
            </>
          )}
        </Chip>
      ))}
    </div>
  );
}
