import { useTranslation } from 'react-i18next';

import type { ToolCategory } from '_enums/Tool/ToolCategory';
import { CategoryHeading } from '_features/Catalog/CategoryHeading';
import { ToolGrid } from '_features/Catalog/ToolGrid';
import { toolsInCategory } from '_features/Tools/registry';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';

export function CategoryOverview({ category }: { category: ToolCategory }) {
  const { t } = useTranslation();

  useDocumentTitle(t(`categories.${category}.name`));

  return (
    <div className="flex flex-col gap-8 py-10 sm:py-14">
      <CategoryHeading category={category} level={1} />
      <ToolGrid tools={toolsInCategory(category)} />
    </div>
  );
}
