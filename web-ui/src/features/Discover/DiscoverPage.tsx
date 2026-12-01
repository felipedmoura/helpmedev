import { Compass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { parseResourceKind } from '_enums/ExternalResource/ResourceKind';
import { ResourceSection } from '_enums/ExternalResource/ResourceSection';
import { ResourceDirectory } from '_features/Resources/ResourceDirectory';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { Eyebrow, Heading, SegmentedControl, Text } from '_ui';

import { usePersonalization } from '_state/usePersonalization';

import { FeedView } from './FeedView';
import { ForYouView } from './ForYouView';

type View = 'foryou' | 'feed' | 'directory';

/**
 * Discover: what is new (found automatically from public sources) and the curated directory of libraries, frameworks,
 * APIs and projects. Old links such as `/discover?kind=library` or `?tag=php` opened the directory and still do.
 */
export function DiscoverPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const directoryLink =
    params.get('view') === 'directory' || params.has('tag') || parseResourceKind(params.get('kind'));
  const { enabled } = usePersonalization();
  // "For you" is chosen on purpose, never the default: the page keeps the same shape for everyone.
  const view: View = directoryLink ? 'directory' : params.get('view') === 'foryou' ? 'foryou' : 'feed';

  useDocumentTitle(t('resources.sections.discover.name'));

  return (
    <div className="flex flex-col gap-6 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <Eyebrow className="flex items-center gap-1.5">
          <Compass aria-hidden className="text-accent-ink size-3.5" />
          {t('resources.sections.discover.eyebrow')}
        </Eyebrow>
        <Heading level={1}>{t('resources.sections.discover.name')}</Heading>
        <Text muted className="max-w-2xl">
          {t('resources.sections.discover.description')}
        </Text>
        <div>
          <SegmentedControl<View>
            label={t('discover.views.label')}
            value={view}
            options={[
              ...(enabled || view === 'foryou'
                ? [{ value: 'foryou' as const, label: t('discover.views.forYou') }]
                : []),
              { value: 'feed', label: t('discover.views.feed') },
              { value: 'directory', label: t('discover.views.directory') },
            ]}
            onChange={(value) => {
              // Each view has its own filters: switching starts that view clean.
              setParams(value === 'feed' ? {} : { view: value });
            }}
          />
        </div>
      </header>

      {view === 'foryou' ? (
        <ForYouView />
      ) : view === 'feed' ? (
        <FeedView />
      ) : (
        <ResourceDirectory
          key={ResourceSection.Discover}
          section={ResourceSection.Discover}
          keep={{ view: 'directory' }}
          embedded
        />
      )}
    </div>
  );
}
