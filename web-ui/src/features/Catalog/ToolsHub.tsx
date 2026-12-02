import { useEffect, type CSSProperties } from 'react';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import { ToolCategoryGroups, ToolCategoryGroup, ToolCategoryInfo, toolCategoryGroups } from '_enums/Tool/ToolCategory';
import { CategoryHeading } from '_features/Catalog/CategoryHeading';
import { SearchField } from '_features/Catalog/SearchField';
import { ToolGrid } from '_features/Catalog/ToolGrid';
import { ToolsArt, TestDataArt, TextNumbersArt } from '_features/Home/art';
import { categoriesInUse, toolsInCategory } from '_features/Tools/registry';
import { categoryPath, homePath } from '_hooks/app/links';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { Heading, Text } from '_ui';

const groupArt = {
  [ToolCategoryGroup.Developer]: ToolsArt,
  [ToolCategoryGroup.TestData]: TestDataArt,
  [ToolCategoryGroup.TextAndNumbers]: TextNumbersArt,
};

/**
 * Second step of the funnel: tools grouped by what the visitor is doing (developing, preparing test data, working
 * with text and numbers), then each group's categories. The complete list follows for people who prefer to scan.
 */
export function ToolsHub() {
  const { t } = useTranslation();
  const { hash } = useLocation();

  useDocumentTitle(t('hub.title'));

  // `/tools#developer` (from the home cards) lands on that group.
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
    }
  }, [hash]);

  return (
    <div className="flex flex-col gap-12 py-8 sm:py-12">
      <header className="reveal flex flex-col gap-4">
        <nav aria-label={t('nav.breadcrumb')} className="text-ink-subtle font-mono text-[11px]">
          <Link to={homePath} className="hover:text-ink">
            {t('nav.home')}
          </Link>{' '}
          / <span aria-current="page">{t('hub.title')}</span>
        </nav>
        <div className="flex flex-col gap-2">
          <Heading level={1}>{t('hub.title')}</Heading>
          <Text muted className="max-w-2xl">
            {t('hub.lead')}
          </Text>
        </div>
        <SearchField />
      </header>

      <div className="flex flex-col gap-6">
        {toolCategoryGroups.map((group, index) => {
          const members = categoriesInUse.filter((category) => ToolCategoryGroups[group].includes(category));
          const Art = groupArt[group];

          if (members.length === 0) {
            return null;
          }

          return (
            <section
              key={group}
              id={group}
              aria-labelledby={`group-${group}`}
              style={{ '--i': index } as CSSProperties}
              className="reveal bg-paper-raised grid scroll-mt-6 gap-5 rounded-md p-4 sm:p-5 md:grid-cols-[13rem_minmax(0,1fr)]"
            >
              <div className="flex flex-col gap-3">
                <div aria-hidden className="bg-paper-sunken h-28 overflow-hidden rounded-sm px-3 pt-2 md:h-32">
                  <Art />
                </div>
                <div className="flex flex-col gap-1">
                  <Heading level={2} id={`group-${group}`}>
                    {t(`nav.groups.${group}`)}
                  </Heading>
                  <Text muted className="text-[13px] leading-snug">
                    {t(`hub.groups.${group}`)}
                  </Text>
                </div>
              </div>
              <ul className="grid content-start gap-2 sm:grid-cols-2">
                {members.map((category) => {
                  const Icon = ToolCategoryInfo[category].icon;

                  return (
                    <li key={category}>
                      <Link
                        to={categoryPath(category)}
                        className="group bg-paper-sunken hover:bg-accent-soft flex h-full items-start gap-3 rounded-md p-3 transition-[background-color,transform] duration-200 ease-(--ease-snap) hover:-translate-y-0.5"
                      >
                        <span className="bg-paper-raised text-accent-ink flex size-9 shrink-0 items-center justify-center rounded-sm transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6">
                          <Icon aria-hidden className="size-4" />
                        </span>
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="flex items-center gap-2 font-semibold tracking-tight">
                            {t(`categories.${category}.name`)}
                            <span className="text-ink-subtle font-mono text-[11px] font-normal">
                              {toolsInCategory(category).length}
                            </span>
                          </span>
                          <span className="text-ink-muted line-clamp-2 text-[13px] leading-snug">
                            {t(`categories.${category}.description`)}
                          </span>
                        </span>
                        <ArrowRight
                          aria-hidden
                          className="text-accent-ink ml-auto size-4 shrink-0 self-center opacity-0 transition-opacity group-hover:opacity-100"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <section aria-labelledby="every-tool" className="flex flex-col gap-8">
        <Heading level={2} id="every-tool">
          {t('hub.every')}
        </Heading>
        {categoriesInUse.map((category) => (
          <section key={category} className="flex flex-col gap-3">
            <CategoryHeading category={category} level={2} linked />
            <ToolGrid tools={toolsInCategory(category)} />
          </section>
        ))}
      </section>
    </div>
  );
}
