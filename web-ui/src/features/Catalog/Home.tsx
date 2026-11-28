import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { CategoryHeading } from '_features/Catalog/CategoryHeading';
import { ToolGrid } from '_features/Catalog/ToolGrid';
import { useToolSearch } from '_features/Catalog/useToolSearch';
import { categoriesInUse, toolsInCategory } from '_features/Tools/registry';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { MessageState } from '_layout/states';
import { Eyebrow, Heading, Text } from '_ui';

export function Home() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const query = params.get('q')?.trim() ?? '';
  const results = useToolSearch(query);

  useDocumentTitle(query ? t('search.label') : undefined);

  return (
    <div className="flex flex-col gap-12 py-10 sm:py-16">
      <section className="reveal grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div className="flex flex-col gap-5">
          <Eyebrow>
            <span className="text-accent-ink">›_</span> {t('home.eyebrow')}
          </Eyebrow>
          <Heading level={1}>{t('home.title')}</Heading>
        </div>
        <Text muted className="max-w-md text-base lg:justify-self-end">
          {t('home.lead')}
        </Text>
      </section>

      {query ? (
        <section aria-labelledby="search-results" className="flex flex-col gap-5">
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
        categoriesInUse.map((category) => (
          <section
            key={category}
            className="border-line-strong grid gap-5 border-t-[1.5px] pt-6 lg:grid-cols-[17rem_1fr] lg:gap-10"
          >
            <CategoryHeading category={category} level={2} linked stacked />
            <ToolGrid tools={toolsInCategory(category)} columns={2} />
          </section>
        ))
      )}
    </div>
  );
}
