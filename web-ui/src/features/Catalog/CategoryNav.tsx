import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';

import { ToolCategoryInfo } from '_enums/Tool/ToolCategory';
import { categoriesInUse } from '_features/Tools/registry';
import { categoryPath, homePath } from '_hooks/app/links';
import { cx } from '_utils/cx';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cx(
    'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm px-2.5 font-mono text-xs font-medium transition-colors',
    isActive ? 'bg-ink text-paper' : 'text-ink-muted hover:text-ink hover:bg-paper-sunken',
  );

export function CategoryNav() {
  const { t } = useTranslation();

  return (
    <nav aria-label={t('nav.categories')} className="-mx-1 flex gap-1 overflow-x-auto px-1 py-1">
      <NavLink to={homePath} end className={linkClass}>
        {t('nav.allTools')}
      </NavLink>
      {categoriesInUse.map((category) => {
        const Icon = ToolCategoryInfo[category].icon;

        return (
          <NavLink key={category} to={categoryPath(category)} className={linkClass}>
            <Icon aria-hidden className="size-3.5" />
            {t(`categories.${category}.name`)}
          </NavLink>
        );
      })}
    </nav>
  );
}
