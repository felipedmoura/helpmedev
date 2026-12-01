import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { contentTopics } from '_enums/Content/ContentTopic';
import { usePersonalization } from '_state/usePersonalization';
import { Button, Chip } from '_ui';

/**
 * What the feed believes you are interested in, and the controls over it: follow a topic to prioritize it, mute it to
 * hide it, reset everything or turn personalization off. All of it lives in this browser.
 */
export function InterestsPanel() {
  const { t } = useTranslation();
  const personalization = usePersonalization();
  const [reset, setReset] = useState(false);
  const byTopic = new Map(personalization.interests.map((interest) => [interest.topic, interest]));

  return (
    <details className="bg-paper-raised rounded-md p-4" open>
      <summary className="cursor-pointer font-semibold">{t('personalization.panel.title')}</summary>
      <div className="mt-3 flex flex-col gap-4">
        <p className="text-ink-muted max-w-3xl text-sm">{t('personalization.panel.help')}</p>
        <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
          {contentTopics.map((topic) => {
            const interest = byTopic.get(topic);
            const choice = personalization.explicit[topic];
            const name = t(`content.topics.${topic}`);

            return (
              <li key={topic} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm">{name}</span>
                  <span className="text-ink-muted font-mono text-xs">
                    {choice === 'follow'
                      ? t('personalization.panel.following')
                      : choice === 'mute'
                        ? t('personalization.panel.muted')
                        : interest && interest.evidence > 0
                          ? `${t('personalization.panel.inferred')} · ${String(Math.round((interest.confidence || 0) * 100))}%`
                          : t('personalization.panel.none')}
                  </span>
                </span>
                <span className="flex shrink-0 gap-1">
                  <Chip
                    className="h-7 px-2.5"
                    pressed={choice === 'follow'}
                    aria-label={`${t('personalization.panel.follow')}: ${name}`}
                    onClick={() => {
                      personalization.follow(topic);
                    }}
                  >
                    {t('personalization.panel.follow')}
                  </Chip>
                  <Chip
                    className="h-7 px-2.5"
                    pressed={choice === 'mute'}
                    aria-label={`${t('personalization.panel.mute')}: ${name}`}
                    onClick={() => {
                      personalization.mute(topic);
                    }}
                  >
                    {t('personalization.panel.mute')}
                  </Chip>
                </span>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              personalization.reset();
              setReset(true);
            }}
          >
            {t('personalization.panel.reset')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              personalization.setEnabled(false);
            }}
          >
            {t('personalization.panel.turnOff')}
          </Button>
          <Link to="/privacy" className="text-ink-muted hover:text-ink text-sm underline underline-offset-4">
            {t('personalization.panel.privacy')}
          </Link>
          <span aria-live="polite" className="text-ok text-sm">
            {reset && t('personalization.panel.resetDone')}
          </span>
        </div>
      </div>
    </details>
  );
}
