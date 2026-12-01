import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { CategoryHeading } from '_features/Catalog/CategoryHeading';
import { SearchField } from '_features/Catalog/SearchField';
import { SemanticSearchControl } from '_features/Search/SemanticSearchControl';
import { ToolGrid } from '_features/Catalog/ToolGrid';
import { useToolSearch } from '_features/Catalog/useToolSearch';
import { categoriesInUse, toolsInCategory } from '_features/Tools/registry';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { MessageState } from '_layout/states';
import { useToolLists } from '_state/usage-context';
import { Eyebrow, Heading, Text } from '_ui';

export function Home() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const query = params.get('q')?.trim() ?? '';
  const results = useToolSearch(query);
  const lists = useToolLists({ recent: 0, frequent: 6 });

  useDocumentTitle(query ? t('search.label') : undefined);

  // Pinned tools first, then the most used ones; each tool once.
  const shortcuts = [...lists.pinned, ...lists.frequent.filter((tool) => !lists.pinned.includes(tool))].slice(0, 6);

  return (
    <div className="flex flex-col gap-10 py-8 sm:py-12">
      <section className="reveal flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Eyebrow>
            <span className="text-accent-ink">›_</span> {t('app.tagline')}
          </Eyebrow>
          <Heading level={1}>{t('home.title')}</Heading>
          {!lists.hasHistory && (
            <Text muted className="max-w-2xl">
              {t('home.lead')}
            </Text>
          )}
        </div>
        <SearchField />
        <SemanticSearchControl />
      </section>

      {query ? (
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
      ) : (
        <>
          {shortcuts.length > 0 && (
            <section aria-labelledby="shortcuts" className="flex flex-col gap-3">
              <Heading level={2} id="shortcuts">
                {t('home.shortcuts')}
              </Heading>
              <ToolGrid tools={shortcuts} />
            </section>
          )}
          {categoriesInUse.map((category) => (
            <section key={category} className="flex flex-col gap-3">
              <CategoryHeading category={category} level={2} linked />
              <ToolGrid tools={toolsInCategory(category)} />
            </section>
          ))}
        </>
      )}
    </div>
  );
}
