import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ToolCategoryInfo, type ToolCategory } from '_enums/Tool/ToolCategory';
import { categoryPath } from '_hooks/app/links';
import { Heading } from '_ui';

/** Category title with its icon and a one-line description. */
export function CategoryHeading({
  category,
  level,
  linked = false,
}: {
  category: ToolCategory;
  level: 1 | 2;
  linked?: boolean;
}) {
  const { t } = useTranslation();
  const Icon = ToolCategoryInfo[category].icon;
  const name = t(`categories.${category}.name`);

  return (
    <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <Heading level={level} className="flex items-center gap-2">
        <Icon aria-hidden className="text-accent-ink size-5" />
        {linked ? (
          <Link to={categoryPath(category)} className="hover:text-accent-ink transition-colors">
            {name}
          </Link>
        ) : (
          name
        )}
      </Heading>
      <p className="text-ink-muted text-sm">{t(`categories.${category}.description`)}</p>
    </header>
  );
}
