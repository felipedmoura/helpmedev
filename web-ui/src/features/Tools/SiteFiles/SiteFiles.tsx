import { useMemo, useState, type ReactNode, type SyntheticEvent } from 'react';
import { FileSearch } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ApiError } from '_api/client';
import { useSiteFiles } from '_api/hooks/web';
import { HttpStatus } from '_enums/HttpStatus';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { useToolTranslation } from '_features/Tools/tool-context';
import type { SiteFile, SiteFilesResult } from '_models/Web';
import { ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, CopyButton, Field, Input, Spinner, Text, TextArea } from '_ui';
import { formatBytes } from '_utils/file';
import { describeApiError } from '_utils/api-errors';

import {
  findSiteIssues,
  isPresent,
  parsePageMetadata,
  parseRobots,
  parseSecurityTxt,
  parseSitemap,
  type PageMetadata,
} from './siteFiles';

const SHOWN_LOCATIONS = 15;

export default function SiteFiles() {
  const { t } = useToolTranslation();
  const { t: tc } = useTranslation();
  const read = useSiteFiles();
  const initial = useInitialInput();
  const [url, setUrl] = useState(initial ?? '');

  const fieldError =
    read.error instanceof ApiError && read.error.status === HttpStatus.UnprocessableEntity
      ? read.error.fieldError('url')
      : undefined;
  const requestError = read.error && !fieldError ? describeApiError(read.error, tc) : undefined;

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();

    if (url.trim()) {
      read.mutate({ url: url.trim() });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Alert>{t('serverNotice')}</Alert>

      <form onSubmit={submit} noValidate>
        <ToolToolbar className="items-start">
          <div className="min-w-64 flex-1">
            <Field label={t('url')} error={fieldError ?? undefined}>
              {(props) => (
                <Input
                  {...props}
                  value={url}
                  placeholder={t('placeholder')}
                  autoComplete="off"
                  autoCapitalize="off"
                  inputMode="url"
                  onChange={(event) => {
                    setUrl(event.target.value);
                  }}
                />
              )}
            </Field>
          </div>
          <Button type="submit" variant="primary" disabled={read.isPending || !url.trim()} className="mt-[22px]">
            {read.isPending ? <Spinner label={t('reading')} /> : <FileSearch aria-hidden className="size-4" />}
            {read.isPending ? t('reading') : t('read')}
          </Button>
        </ToolToolbar>
      </form>

      {requestError && <Alert tone="danger">{requestError}</Alert>}
      {read.data ? <Report result={read.data} /> : !requestError && <Text muted>{t('empty')}</Text>}
    </div>
  );
}

function Report({ result }: { result: SiteFilesResult }) {
  const { t } = useToolTranslation();
  const [now] = useState(() => new Date());
  const found = result.files.filter((file) => isPresent(file)).length;
  const findings = useMemo(() => findSiteIssues(result.files, now), [result.files, now]);

  return (
    <section aria-label={t('summary')} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <span className="font-mono text-sm break-all">{result.origin}</span>
        <span className="text-ink-muted font-mono text-xs">
          {t('foundCount', { found, total: result.files.length })} · {t('duration', { ms: result.duration_ms })}
        </span>
      </div>

      {findings.length > 0 && (
        <div className="flex flex-col gap-2">
          {findings.map((finding) => (
            <Alert key={finding.id} tone={finding.tone}>
              {t(`finding_${finding.id}`)}
            </Alert>
          ))}
        </div>
      )}

      <ul className="flex flex-col gap-4">
        {result.files.map((file) => (
          <li key={file.name}>
            <FileCard file={file} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function statusTone(file: SiteFile) {
  if (file.error) {
    return 'danger' as const;
  }

  return isPresent(file) ? ('ok' as const) : ('muted' as const);
}

function FileCard({ file }: { file: SiteFile }) {
  const { t } = useToolTranslation();

  return (
    <article className="bg-paper-raised flex flex-col gap-3 rounded-md p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-mono text-sm font-semibold">{t(`file_${file.name}`)}</h3>
        <span className="text-ink-muted font-mono text-xs">{file.path}</span>
        <Badge tone={statusTone(file)}>{file.status === null ? t('noResponse') : String(file.status)}</Badge>
        {file.content_type && <span className="text-ink-muted font-mono text-xs">{file.content_type}</span>}
        {file.bytes > 0 && (
          <span className="text-ink-muted font-mono text-xs">
            {formatBytes(file.bytes)}
            {file.truncated && ` · ${t('truncated')}`}
          </span>
        )}
      </div>

      {file.error && <Alert tone="danger">{t(`error_${file.error}`)}</Alert>}
      {!file.error && !isPresent(file) && (
        <Text muted>{file.status === 404 ? t('notFound') : t('notAvailable', { status: file.status ?? '—' })}</Text>
      )}

      {isPresent(file) && (
        <>
          <Parsed file={file} />
          <details>
            <summary className="text-ink-muted hover:text-ink cursor-pointer font-mono text-xs">{t('raw')}</summary>
            <div className="mt-2 flex flex-col gap-2">
              <div className="flex justify-end">
                <CopyButton value={file.body} />
              </div>
              <TextArea
                aria-label={`${t(`file_${file.name}`)} (${t('raw')})`}
                value={file.body}
                readOnly
                wrap="off"
                className="min-h-40 overflow-x-auto"
              />
            </div>
          </details>
        </>
      )}
    </article>
  );
}

function Parsed({ file }: { file: SiteFile & { body: string } }) {
  switch (file.name) {
    case 'home':
      return <HomeView file={file} />;
    case 'robots':
      return <RobotsView body={file.body} />;
    case 'sitemap':
      return <SitemapView body={file.body} />;
    case 'security':
      return <SecurityView body={file.body} />;
    default:
      return null;
  }
}

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,10rem)_1fr]">
      {rows
        .filter(([, value]) => value !== null && value !== undefined && value !== '')
        .map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-ink-muted font-mono text-xs">{name}</dt>
            <dd className="font-mono text-xs break-all">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

function HomeView({ file }: { file: SiteFile & { body: string } }) {
  const { t } = useToolTranslation();
  const page: PageMetadata = useMemo(() => parsePageMetadata(file.body, file.truncated), [file.body, file.truncated]);
  const social = { ...page.openGraph, ...page.twitter };

  return (
    <div className="flex flex-col gap-3">
      {page.headCut && <Alert>{t('headCut')}</Alert>}
      <Rows
        rows={[
          [t('page_title'), page.title ? `${page.title} (${String(page.title.length)})` : null],
          [t('page_description'), page.description ? `${page.description} (${String(page.description.length)})` : null],
          [t('page_canonical'), page.canonical],
          [t('page_language'), page.language],
          [t('page_robots'), page.robots],
          [t('page_viewport'), page.viewport],
          [t('page_charset'), page.charset],
          [t('page_themeColor'), page.themeColor],
          [t('page_icons'), page.icons.join(', ')],
          [t('page_h1'), String(page.h1Count)],
          [t('page_structuredData'), page.structuredData.join(', ')],
          [t('page_alternates'), page.alternates.map((entry) => entry.hreflang).join(', ')],
        ]}
      />
      {Object.keys(social).length > 0 && (
        <details>
          <summary className="text-ink-muted hover:text-ink cursor-pointer font-mono text-xs">
            {t('page_social', { count: Object.keys(social).length })}
          </summary>
          <div className="mt-2">
            <Rows rows={Object.entries(social)} />
          </div>
        </details>
      )}
    </div>
  );
}

function RobotsView({ body }: { body: string }) {
  const { t } = useToolTranslation();
  const robots = useMemo(() => parseRobots(body), [body]);

  return (
    <div className="flex flex-col gap-3">
      {robots.groups.map((group, index) => (
        <div
          key={`${group.agents.join(',')}-${String(index)}`}
          className="bg-paper-sunken flex flex-col gap-1 rounded-sm p-3"
        >
          <div className="flex flex-wrap gap-1.5">
            {group.agents.map((agent) => (
              <Badge key={agent} tone="accent">
                {agent}
              </Badge>
            ))}
          </div>
          <Rows
            rows={[
              [t('robots_disallow'), group.disallow.join('  ')],
              [t('robots_allow'), group.allow.join('  ')],
              [t('robots_crawlDelay'), group.crawlDelay === null ? null : String(group.crawlDelay)],
            ]}
          />
          {group.disallow.length === 0 && group.allow.length === 0 && <Text muted>{t('robots_allowsAll')}</Text>}
        </div>
      ))}
      <Rows rows={[[t('robots_sitemaps'), robots.sitemaps.join('  ')]]} />
    </div>
  );
}

function SitemapView({ body }: { body: string }) {
  const { t } = useToolTranslation();
  const sitemap = useMemo(() => parseSitemap(body), [body]);

  if (!sitemap) {
    return <Alert tone="warn">{t('sitemap_invalid')}</Alert>;
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="font-mono text-xs">
        {t(sitemap.kind === 'index' ? 'sitemap_index' : 'sitemap_urlset', { count: sitemap.total })}
      </span>
      <ul className="flex flex-col gap-0.5">
        {sitemap.locations.slice(0, SHOWN_LOCATIONS).map((location) => (
          <li key={location} className="text-ink-muted font-mono text-xs break-all">
            {location}
          </li>
        ))}
      </ul>
      {sitemap.total > SHOWN_LOCATIONS && (
        <Text muted>{t('sitemap_more', { count: sitemap.total - SHOWN_LOCATIONS })}</Text>
      )}
    </div>
  );
}

function SecurityView({ body }: { body: string }) {
  const { t, i18n } = useToolTranslation();
  const [now] = useState(() => new Date());
  const security = useMemo(() => parseSecurityTxt(body), [body]);
  const format = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long', timeZone: 'UTC' });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5">
        {security.signed && <Badge tone="ok">{t('security_signed')}</Badge>}
        {security.expires && (
          <Badge tone={security.expires < now ? 'danger' : 'ok'}>
            {t(security.expires < now ? 'security_expired' : 'security_expires', {
              date: format.format(security.expires),
            })}
          </Badge>
        )}
      </div>
      <Rows
        rows={security.fields.map((field, index): [string, ReactNode] => [
          `${field.name} #${String(index + 1)}`,
          field.value,
        ])}
      />
    </div>
  );
}
