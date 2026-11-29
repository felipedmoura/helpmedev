import { useId, useMemo, useState } from 'react';
import { Clock, Plus, X } from 'lucide-react';

import { asString, type OptionDef } from '_features/Tools/Kit/option-values';
import { ShareLink } from '_features/Tools/Kit/ShareLink';
import { useSharedState } from '_features/Tools/Kit/useSharedState';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolToolbar } from '_layout/tool';
import { Alert, Badge, Button, Field, Input, Text } from '_ui';

import { allZones, defaultZones, formatOffset, fromZonedTime, isValidZone, viewIn } from './timezones';

const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

function nowIn(zone: string): { date: string; time: string } {
  const view = viewIn(new Date(), zone, zone);

  return { date: view.date, time: view.time };
}

const initialNow = nowIn(isValidZone(localZone) ? localZone : 'UTC');

const options: readonly OptionDef[] = [
  { kind: 'date', key: 'date', label: 'date', default: initialNow.date },
  { kind: 'text', key: 'time', label: 'time', default: initialNow.time },
  { kind: 'text', key: 'from', label: 'from', default: isValidZone(localZone) ? localZone : 'UTC' },
  { kind: 'text', key: 'zones', label: 'zones', default: defaultZones.join(',') },
];

const label = (zone: string): string => zone.replace(/_/g, ' ');

export function TimezoneConverter() {
  const { t, i18n } = useToolTranslation();
  const shared = useSharedState(options);
  const [values, setValues] = useState(shared.values);
  const [adding, setAdding] = useState('');
  const listId = useId();
  const zonesList = useMemo(() => allZones(), []);
  const date = asString(values.date);
  const time = asString(values.time);
  const from = asString(values.from);
  const zones = asString(values.zones)
    .split(',')
    .map((zone) => zone.trim())
    .filter((zone, index, all) => isValidZone(zone) && all.indexOf(zone) === index);
  const instant = fromZonedTime(date, time, from);
  const set = (patch: Record<string, string>) => {
    setValues({ ...values, ...patch });
  };
  const weekday = (iso: string) =>
    new Intl.DateTimeFormat(i18n.language, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(`${iso}T00:00:00Z`));
  const hours = (value: number) =>
    value === 0
      ? '±0 h'
      : `${value > 0 ? '+' : '−'}${String(Math.abs(value)).replace('.5', ':30').replace('.75', ':45')} h`;

  const add = () => {
    if (isValidZone(adding) && !zones.includes(adding)) {
      set({ zones: [...zones, adding].join(',') });
      setAdding('');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <datalist id={listId}>
        {zonesList.map((zone) => (
          <option key={zone} value={zone} />
        ))}
      </datalist>

      <ToolToolbar>
        <Field label={t('date')}>
          {(props) => (
            <Input
              {...props}
              type="date"
              value={date}
              onChange={(event) => {
                set({ date: event.target.value });
              }}
            />
          )}
        </Field>
        <Field label={t('time')}>
          {(props) => (
            <Input
              {...props}
              type="time"
              value={time}
              onChange={(event) => {
                set({ time: event.target.value });
              }}
            />
          )}
        </Field>
        <Field label={t('from')}>
          {(props) => (
            <Input
              {...props}
              list={listId}
              value={from}
              autoComplete="off"
              aria-invalid={!isValidZone(from) ? true : undefined}
              onChange={(event) => {
                set({ from: event.target.value });
              }}
            />
          )}
        </Field>
        <div className="ml-auto flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => {
              set(nowIn(isValidZone(from) ? from : 'UTC'));
            }}
          >
            <Clock aria-hidden className="size-3.5" />
            {t('now')}
          </Button>
          <ShareLink options={options} values={values} />
        </div>
      </ToolToolbar>

      {!instant ? (
        <Alert tone="danger">{t('invalid')}</Alert>
      ) : (
        <div className="bg-paper-raised overflow-x-auto rounded-md">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">{t('results')}</caption>
            <thead className="bg-paper-sunken text-ink-muted font-mono text-xs">
              <tr>
                <th scope="col" className="px-3 py-2">
                  {t('zone')}
                </th>
                <th scope="col" className="px-3 py-2">
                  {t('localTime')}
                </th>
                <th scope="col" className="px-3 py-2">
                  {t('offset')}
                </th>
                <th scope="col" className="px-3 py-2">
                  {t('difference')}
                </th>
                <th scope="col" className="px-3 py-2">
                  <span className="sr-only">{t('remove')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {[from, ...zones.filter((zone) => zone !== from)].map((zone) => {
                const view = viewIn(instant, zone, from);

                return (
                  <tr key={zone} className="border-line border-t align-middle">
                    <th scope="row" className="px-3 py-2 font-medium">
                      {label(zone)}
                      {zone === from && (
                        <Badge tone="accent" className="ml-2">
                          {t('source')}
                        </Badge>
                      )}
                    </th>
                    <td className="px-3 py-2">
                      <span className="font-mono text-base font-semibold">{view.time}</span>{' '}
                      <span className="text-ink-muted text-xs">{weekday(view.date)}</span>
                      {view.dayShift !== 0 && (
                        <Badge tone="warn" className="ml-2">
                          {view.dayShift > 0 ? t('nextDay') : t('previousDay')}
                        </Badge>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">
                      {formatOffset(view.offset)}
                      {view.dst && (
                        <Badge tone="ok" className="ml-2" title={t('dstHint')}>
                          {t('dst')}
                        </Badge>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">{zone === from ? '—' : hours(view.difference)}</td>
                    <td className="px-3 py-2 text-right">
                      {zone !== from && (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={t('removeZone', { zone: label(zone) })}
                          onClick={() => {
                            set({ zones: zones.filter((item) => item !== zone).join(',') });
                          }}
                        >
                          <X aria-hidden className="size-3.5" />
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <form
        className="flex flex-wrap items-start gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <div className="min-w-64 flex-1 sm:max-w-sm">
          <Field label={t('addZone')} hint={t('addHint')}>
            {(props) => (
              <Input
                {...props}
                list={listId}
                value={adding}
                autoComplete="off"
                placeholder="Europe/Berlin"
                onChange={(event) => {
                  setAdding(event.target.value);
                }}
              />
            )}
          </Field>
        </div>
        <Button type="submit" disabled={!isValidZone(adding)} className="mt-[22px]">
          <Plus aria-hidden className="size-4" />
          {t('add')}
        </Button>
      </form>

      <Text muted className="text-xs">
        {t('note')}
      </Text>
    </div>
  );
}
