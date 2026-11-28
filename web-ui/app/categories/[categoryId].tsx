import { useParams } from 'react-router';

import { NotFound } from '_app/+not-found';
import { isToolCategory } from '_enums/Tool/ToolCategory';
import { CategoryOverview } from '_features/Catalog/CategoryOverview';
import { categoriesInUse } from '_features/Tools/registry';

export function CategoryRoute() {
  const { categoryId } = useParams();

  if (!isToolCategory(categoryId) || !categoriesInUse.includes(categoryId)) {
    return <NotFound />;
  }

  return <CategoryOverview category={categoryId} />;
}
