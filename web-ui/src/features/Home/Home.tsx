import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';

import { MoreResults } from '_features/Catalog/MoreResults';
import { SearchField } from '_features/Catalog/SearchField';
import { ToolGrid } from '_features/Catalog/ToolGrid';
import { useToolSearch } from '_features/Catalog/useToolSearch';
import { recommendTools } from '_features/Discover/recommend';
import { DotGrid, FreeArt, HeroArt, LocalArt, OpenArt } from '_features/Home/art';
import { IntentCard } from '_features/Home/IntentCard';
import { Intent, intents } from '_features/Home/intents';
import { SemanticSearchControl } from '_features/Search/SemanticSearchControl';
import { tools as allTools } from '_features/Tools/registry';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { MessageState } from '_layout/states';
import { usePersonalization } from '_state/usePersonalization';
import { useToolLists } from '_state/usage-context';
import { Eyebrow, Heading, Text } from '_ui';

const trust = [
  { id: 'local', art: LocalArt },
  { id: 'open', art: OpenArt },
  { id: 'free', art: FreeArt },
] as const;

/**
 * Home is a funnel, not a catalog: the first screen asks what the visitor came to do and sends them to the right
 * area; the tools themselves live one level down (`/tools`). Typing a search skips the funnel and lists matches.
 */
export function Home() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const query = params.get('q')?.trim() ?? '';
  const results = useToolSearch(query);
  const lists = useToolLists({ recent: 0, frequent: 6 });
  const personalization = usePersonalization();

  useDocumentTitle(query ? t('search.label') : undefined);

  // Pinned tools first, then the most used ones; each tool once.
  const shortcuts = [...lists.pinned, ...lists.frequent.filter((tool) => !lists.pinned.includes(tool))].slice(0, 6);
  // Suggestions follow interests the person has shown or chosen; shortcuts they already see are not repeated.
  const picked = personalization.enabled
    ? recommendTools(allTools, personalization.interests, new Set(shortcuts.map((tool) => tool.id)))
    : [];

  return (
    <div className="flex flex-col gap-14 py-8 sm:py-12">
      <section className="reveal relative grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <DotGrid className="absolute -inset-x-6 -top-8 -z-10 h-[120%] mask-[radial-gradient(ellipse_at_30%_30%,black,transparent_70%)] opacity-70" />
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Eyebrow>
              <span className="text-accent-ink">›_</span> {t('app.tagline')}
            </Eyebrow>
            <Heading level={1}>{t('home.title')}</Heading>
            <Text muted className="max-w-2xl">
              {t('home.lead')}
            </Text>
          </div>
          <SearchField />
          <SemanticSearchControl />
        </div>
        {!query && (
          <div aria-hidden className="hidden h-60 lg:block">
            <HeroArt className="animate-fade-in" />
          </div>
        )}
      </section>

      {query ? (
        <>
          <section aria-labelledby="search-results" className="flex flex-col gap-4">
            <h2 id="search-results" className="text-ink-muted font-mono text-sm" aria-live="polite">
              {t('search.results', { count: results.length })}
            </h2>
            {results.length > 0 ? (
              <ToolGrid tools={results} />
            ) : (
              <MessageState title={t('home.emptyTitle', { query })} body={t('home.emptyBody')} />
            )}
          </section>
          <MoreResults query={query} />
        </>
      ) : (
        <>
          <section aria-labelledby="intents" className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <Heading level={2} id="intents">
                {t('home.intent.title')}
              </Heading>
              <Text muted className="text-sm">
                {t('home.intent.lead')}
              </Text>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {intents.map((intent, index) => (
                <IntentCard
                  key={intent.id}
                  intent={intent}
                  index={index}
                  count={intent.id === Intent.Tools ? allTools.length : undefined}
                />
              ))}
            </ul>
          </section>

          {shortcuts.length > 0 && (
            <section aria-labelledby="shortcuts" className="flex flex-col gap-3">
              <Heading level={2} id="shortcuts">
                {t('home.shortcuts')}
              </Heading>
              <ToolGrid tools={shortcuts} />
            </section>
          )}

          {picked.length > 0 && (
            <section aria-labelledby="picked" className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <Heading level={2} id="picked">
                  {t('personalization.home.title')}
                </Heading>
                <Text muted className="text-sm">
                  {t('personalization.home.note')}
                </Text>
              </div>
              <ToolGrid tools={picked} />
            </section>
          )}

          <section aria-labelledby="trust" className="flex flex-col gap-5">
            <Heading level={2} id="trust">
              {t('home.trust.title')}
            </Heading>
            <ul className="grid gap-4 md:grid-cols-3">
              {trust.map(({ id, art: Art }) => (
                <li key={id} className="bg-paper-sunken flex items-center gap-4 rounded-md p-4">
                  <div aria-hidden className="h-20 w-28 shrink-0">
                    <Art />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Heading level={3}>{t(`home.trust.${id}.title`)}</Heading>
                    <Text muted className="text-[13px] leading-snug">
                      {t(`home.trust.${id}.body`)}
                    </Text>
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-ink-muted text-sm">
              <Link
                to="/roadmap"
                className="text-accent-ink inline-flex items-center gap-1 font-mono underline-offset-4 hover:underline"
              >
                {t('home.roadmap')}
                <ArrowRight aria-hidden className="size-3.5" />
              </Link>
            </p>
          </section>
        </>
      )}
    </div>
  );
}
