import { useMemo, useState, type DragEvent } from 'react';

import { ExplainButton } from '_features/Assistant/ExplainButton';
import { downloadText } from '_features/Tools/Kit/download';
import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { ToolPane } from '_layout/tool';
import { Alert, Badge, Button, FilePicker, Input, Select, TextArea } from '_ui';
import { formatBytes, readTextFile } from '_utils/file';

import { harSummaryText } from './harSummary';
import {
  filterEntries,
  parseHar,
  resourceTypes,
  sanitizeHar,
  type HarEntry,
  type HarFilter,
  type ResourceType,
  type StatusClass,
} from './har';
import { HAR_SAMPLE } from './har.samples';

const MAX_HAR_BYTES = 100 * 1024 * 1024;
const PAGE = 200;

type Sort = 'start' | 'time' | 'size';

const ms = (value: number): string => (value >= 1000 ? `${(value / 1000).toFixed(2)} s` : `${Math.round(value)} ms`);
const size = (value: number): string => (value > 0 ? formatBytes(value) : '—');

const statusTone: Record<StatusClass, 'ok' | 'muted' | 'warn' | 'danger'> = {
  ok: 'ok',
  redirect: 'muted',
  client: 'warn',
  server: 'danger',
  failed: 'danger',
};

/** Connection setup, waiting for the first byte and download, as shares of the request time. */
function phases(entry: HarEntry): { key: string; share: number; className: string }[] {
  // `ssl` is already included in `connect` (HAR 1.2), so it is not added again.
  const { blocked, dns, connect, send, wait, receive } = entry.timings;
  const total = blocked + dns + connect + send + wait + receive || 1;

  return [
    { key: 'queue', share: (blocked + send) / total, className: 'bg-ink-muted/40' },
    { key: 'connect', share: (dns + connect) / total, className: 'bg-warn' },
    { key: 'wait', share: wait / total, className: 'bg-accent' },
    { key: 'receive', share: receive / total, className: 'bg-ok' },
  ];
}

function Waterfall({ entry, finish }: { entry: HarEntry; finish: number }) {
  const left = finish > 0 ? (entry.start / finish) * 100 : 0;
  const width = finish > 0 ? Math.max((entry.time / finish) * 100, 0.4) : 0;

  return (
    <span aria-hidden className="relative hidden h-3 md:block">
      <span
        className="absolute inset-y-0 flex overflow-hidden rounded-sm"
        style={{ left: `${left}%`, width: `${width}%` }}
      >
        {phases(entry).map((phase) => (
          <span key={phase.key} className={phase.className} style={{ width: `${phase.share * 100}%` }} />
        ))}
      </span>
    </span>
  );
}

export function HarAnalyzer() {
  const { t } = useToolTranslation();
  const initial = useInitialInput();
  const [har, setHar] = useState(initial ?? HAR_SAMPLE);
  const [fileName, setFileName] = useState<string | undefined>(initial ? undefined : t('sampleName'));
  const [fileError, setFileError] = useState<string>();
  const [filter, setFilter] = useState<HarFilter>({ text: '', type: '', status: '', domain: '' });
  const [sort, setSort] = useState<Sort>('start');
  const [limit, setLimit] = useState(PAGE);
  const result = useMemo(() => (har.trim() ? parseHar(har) : undefined), [har]);

  const loadFile = async (file: File) => {
    const read = await readTextFile(file, MAX_HAR_BYTES);

    if (read.ok) {
      setHar(read.value);
      setFileName(`${read.name} · ${formatBytes(file.size)}`);
      setFileError(undefined);
      setLimit(PAGE);
    } else {
      setFileError(
        t(read.reason === 'tooLarge' ? 'fileTooLarge' : 'fileUnreadable', { size: formatBytes(MAX_HAR_BYTES) }),
      );
    }
  };
  const onDrop = (event: DragEvent) => {
    const file = event.dataTransfer.files[0];

    if (file) {
      event.preventDefault();
      void loadFile(file);
    }
  };

  const entries = useMemo(() => (result?.ok ? result.entries : []), [result]);
  const summary = result?.ok ? result.summary : undefined;
  const visible = useMemo(() => {
    const filtered = filterEntries(entries, filter);

    return sort === 'start'
      ? filtered
      : [...filtered].sort((a, b) => (sort === 'time' ? b.time - a.time : b.transferSize - a.transferSize));
  }, [entries, filter, sort]);
  const update = (patch: Partial<HarFilter>) => {
    setFilter({ ...filter, ...patch });
    setLimit(PAGE);
  };

  return (
    <div className="flex flex-col gap-5">
      <Alert>{t('privacy')}</Alert>

      <ToolPane
        title={t('har')}
        actions={
          <>
            <ExplainButton kind="har" text={harSummaryText(entries)} />
            <FilePicker accept=".har,.json,application/json" onFile={(file) => void loadFile(file)}>
              {t('openHar')}
            </FilePicker>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setHar(HAR_SAMPLE);
                setFileName(t('sampleName'));
              }}
            >
              {t('sample')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setHar('');
                setFileName(undefined);
              }}
            >
              {t('clear')}
            </Button>
          </>
        }
      >
        <div
          onDragOver={(event) => {
            event.preventDefault();
          }}
          onDrop={onDrop}
          className="flex flex-col gap-2"
        >
          {fileName ? (
            <p className="bg-paper-sunken flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-sm">
              <span className="font-mono text-xs">{fileName}</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setFileName(undefined);
                }}
              >
                {t('showJson')}
              </Button>
            </p>
          ) : (
            <TextArea
              aria-label={t('har')}
              value={har}
              spellCheck={false}
              placeholder={t('placeholder')}
              className="min-h-32 font-mono text-xs"
              onChange={(event) => {
                setHar(event.target.value);
              }}
            />
          )}
          <p className="text-ink-muted text-xs">{t('howTo')}</p>
          {fileError && <Alert tone="danger">{fileError}</Alert>}
        </div>
      </ToolPane>

      {result && !result.ok && <Alert tone="danger">{t(result.error === 'json' ? 'invalidJson' : 'notHar')}</Alert>}

      {summary && (
        <>
          <section aria-label={t('summary')} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">{t('requests', { count: summary.requests })}</Badge>
              <Badge>{t('transferred', { size: formatBytes(summary.transferSize) })}</Badge>
              <Badge>{t('resources', { size: formatBytes(summary.contentSize) })}</Badge>
              <Badge>{t('finish', { time: ms(summary.finish) })}</Badge>
              {summary.onContentLoad !== undefined && (
                <Badge>{t('domContentLoaded', { time: ms(summary.onContentLoad) })}</Badge>
              )}
              {summary.onLoad !== undefined && <Badge>{t('load', { time: ms(summary.onLoad) })}</Badge>}
              <Badge tone={summary.errors ? 'danger' : 'ok'}>{t('errors', { count: summary.errors })}</Badge>
              <Badge>{t('domains', { count: summary.domains.length })}</Badge>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {summary.byType.map((item) => (
                <span key={item.type} className="text-ink-muted">
                  <span className="text-ink font-medium">{t(`type_${item.type}`)}</span> {item.count} ·{' '}
                  {formatBytes(item.size)}
                </span>
              ))}
            </div>
            <div>
              <Button
                size="sm"
                onClick={() => {
                  const clean = sanitizeHar(har);

                  downloadText('sanitized.har', clean.text, 'application/json');
                }}
              >
                {t('downloadSanitized')}
              </Button>
            </div>
          </section>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <Input
              aria-label={t('search')}
              placeholder={t('search')}
              value={filter.text}
              onChange={(event) => {
                update({ text: event.target.value });
              }}
            />
            <Select<ResourceType | ''>
              aria-label={t('type')}
              value={filter.type}
              onValueChange={(type) => {
                update({ type });
              }}
              options={[
                { value: '', label: t('allTypes') },
                ...resourceTypes.map((type) => ({ value: type, label: t(`type_${type}`) })),
              ]}
            />
            <Select<HarFilter['status']>
              aria-label={t('status')}
              value={filter.status}
              onValueChange={(status) => {
                update({ status });
              }}
              options={(['', 'errors', 'ok', 'redirect', 'client', 'server', 'failed'] as const).map((value) => ({
                value,
                label: t(`status_${value || 'all'}`),
              }))}
            />
            <Select
              aria-label={t('domain')}
              value={filter.domain}
              onValueChange={(domain) => {
                update({ domain });
              }}
              options={[
                { value: '', label: t('allDomains') },
                ...summary.domains.map((domain) => ({ value: domain, label: domain })),
              ]}
            />
            <Select<Sort>
              aria-label={t('sortBy')}
              value={sort}
              onValueChange={setSort}
              options={(['start', 'time', 'size'] as const).map((value) => ({ value, label: t(`sort_${value}`) }))}
            />
          </div>

          <section aria-label={t('requestsList')} className="flex flex-col gap-1">
            <div className="text-ink-muted flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>{t('shown', { shown: Math.min(visible.length, limit), total: entries.length })}</span>
              <span className="flex flex-wrap items-center gap-3" aria-hidden>
                {(['queue', 'connect', 'wait', 'receive'] as const).map((key, index) => (
                  <span key={key} className="flex items-center gap-1">
                    <span
                      className={`inline-block size-2.5 rounded-sm ${['bg-ink-muted/40', 'bg-warn', 'bg-accent', 'bg-ok'][index] ?? ''}`}
                    />
                    {t(`phase_${key}`)}
                  </span>
                ))}
              </span>
            </div>
            {visible.slice(0, limit).map((entry) => (
              <details key={entry.index} className="bg-paper-raised group rounded-md">
                <summary className="grid cursor-pointer grid-cols-[3.5rem_minmax(0,1fr)_4.5rem_4.5rem] items-center gap-3 px-3 py-1.5 text-sm md:grid-cols-[3.5rem_minmax(0,2fr)_4.5rem_4.5rem_minmax(0,1.4fr)]">
                  <Badge tone={statusTone[entry.statusClass]}>{entry.status || t('failedShort')}</Badge>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-mono text-xs" title={entry.url}>
                      {entry.method !== 'GET' && <strong className="mr-1.5">{entry.method}</strong>}
                      {entry.name}
                    </span>
                    <span className="text-ink-muted truncate text-xs">
                      {entry.host} · {t(`type_${entry.type}`)}
                      {entry.fromCache && ` · ${t('cached')}`}
                    </span>
                  </span>
                  <span className="text-right font-mono text-xs">{size(entry.transferSize)}</span>
                  <span className="text-right font-mono text-xs">{ms(entry.time)}</span>
                  <Waterfall entry={entry} finish={summary.finish} />
                </summary>
                <div className="flex flex-col gap-3 border-t border-current/10 px-3 py-3 text-xs">
                  <p className="font-mono break-all">{entry.url}</p>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr_auto_1fr]">
                    {(
                      [
                        [t('statusText'), `${entry.status} ${entry.statusText}`.trim()],
                        [t('mime'), entry.mimeType || '—'],
                        [t('protocol'), entry.httpVersion ?? '—'],
                        [t('server'), entry.serverIp ?? '—'],
                        [t('resourceSize'), size(entry.contentSize)],
                        [t('startedAt'), ms(entry.start)],
                        ...Object.entries(entry.timings).map(([phase, value]): [string, string] => [
                          t(`timing_${phase}`),
                          ms(value),
                        ]),
                      ] as [string, string][]
                    ).map(([label, value]) => (
                      <div key={label} className="contents">
                        <dt className="text-ink-muted">{label}</dt>
                        <dd className="font-mono">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {(
                    [
                      [t('requestHeaders'), entry.requestHeaders],
                      [t('responseHeaders'), entry.responseHeaders],
                    ] as const
                  ).map(([title, list]) =>
                    list.length ? (
                      <div key={title} className="flex flex-col gap-1">
                        <p className="text-ink-muted font-mono uppercase">{title}</p>
                        {list.map(([name, value], index) => (
                          <p key={index} className="font-mono break-all">
                            <span className="text-ink-muted">{name}:</span> {value}
                          </p>
                        ))}
                      </div>
                    ) : null,
                  )}
                </div>
              </details>
            ))}
            {visible.length > limit && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setLimit(visible.length);
                }}
              >
                {t('showAll', { count: visible.length })}
              </Button>
            )}
          </section>
        </>
      )}
    </div>
  );
}
