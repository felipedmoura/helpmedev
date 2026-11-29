import { useState } from 'react';

import { Locale } from '_enums/Locale';
import { useToolTranslation } from '_features/Tools/tool-context';
import { Badge, Field, Input, Text } from '_ui';

import { searchStatuses, statusClass } from './httpStatus';

const tones = { '1xx': 'neutral', '2xx': 'ok', '3xx': 'accent', '4xx': 'warn', '5xx': 'danger' } as const;

export function HttpStatusReference() {
  const { t, i18n } = useToolTranslation();
  const [query, setQuery] = useState('');
  const locale = Object.values(Locale).find((value) => i18n.language.startsWith(value)) ?? Locale.En;
  const results = searchStatuses(query, locale);

  return (
    <div className="flex flex-col gap-5">
      <div className="max-w-md">
        <Field label={t('search')} hint={t('searchHint')}>
          {(props) => (
            <Input
              {...props}
              type="search"
              value={query}
              autoComplete="off"
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          )}
        </Field>
      </div>

      {results.length === 0 ? (
        <Text muted>{t('noResults')}</Text>
      ) : (
        <ul aria-label={t('results')} className="flex flex-col gap-2">
          {results.map((entry) => (
            <li
              key={entry.code}
              className="bg-paper-raised flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-md px-4 py-3"
            >
              <Badge tone={tones[statusClass(entry.code)]}>{entry.code}</Badge>
              <span className="font-mono text-sm font-semibold">{entry.name}</span>
              <span className="text-ink-muted w-full text-sm sm:w-auto sm:flex-1">{entry.meaning[locale]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
