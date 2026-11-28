import { ResourceSection } from '_enums/ExternalResource/ResourceSection';
import { ResourceDirectory } from '_features/Resources/ResourceDirectory';

export function DiscoverRoute() {
  return <ResourceDirectory key={ResourceSection.Discover} section={ResourceSection.Discover} />;
}
