import { ResourceSection } from '_enums/ExternalResource/ResourceSection';
import { ResourceDirectory } from '_features/Resources/ResourceDirectory';

export function WorkbenchRoute() {
  return <ResourceDirectory key={ResourceSection.Workbench} section={ResourceSection.Workbench} />;
}
