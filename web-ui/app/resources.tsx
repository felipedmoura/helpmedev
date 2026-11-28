import { ResourceSection } from '_enums/ExternalResource/ResourceSection';
import { ResourceDirectory } from '_features/Resources/ResourceDirectory';

export function ResourcesRoute() {
  return <ResourceDirectory key={ResourceSection.Resources} section={ResourceSection.Resources} />;
}
