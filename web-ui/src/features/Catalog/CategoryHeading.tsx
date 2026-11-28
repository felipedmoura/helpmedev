import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ToolCategoryInfo, type ToolCategory } from '_enums/Tool/ToolCategory';
import { categoryPath } from '_hooks/app/links';
import { Heading, Text } from '_ui';

export function CategoryHeading({
  category,
  level,
  linked = false,
  stacked = false,
}: {
  category: ToolCategory;
  level: 1 | 2;
  linked?: boolean;
  /** Vertical label used beside a tool grid. */
  stacked?: boolean;
}) {
  const { t } = useTranslation();
  const number = String(ToolCategoryInfo[category].order).padStart(2, '0');
  const name = t(`categories.${category}.name`);

  return (
    <header
      className={
        stacked
          ? 'flex flex-col gap-2 lg:sticky lg:top-32 lg:self-start'
          : 'border-line-strong flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-b-[1.5px] pb-3'
      }
    >
      <div className="flex items-baseline gap-3">
        <span className="text-accent-ink font-mono text-sm font-semibold">{number}</span>
        <Heading level={level} className={level === 1 ? 'text-4xl sm:text-5xl' : undefined}>
          {linked ? (
            <Link to={categoryPath(category)} className="hover:text-accent-ink transition-colors">
              {name}
            </Link>
          ) : (
            name
          )}
        </Heading>
      </div>
      <Text muted className="text-sm">
        {t(`categories.${category}.description`)}
      </Text>
    </header>
  );
}
