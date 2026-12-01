import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { apiUrl } from '_config';
import { Badge, CopyButton, SegmentedControl, Text } from '_ui';

import {
  rateLimitedExample,
  serverEndpoints,
  unavailableExample,
  validationErrorExample,
  type ServerEndpoint,
} from './endpoints';
import { CodeBlock, CodeTabs, FieldTable, Rich, Section, type CodeTab } from './parts';
import { laravelSnippets } from './laravel';
import { endpointUrl, languageLabels, pretty, serverLanguages, serverSnippet } from './snippets';

type ResponseTab = '200' | '422' | '429' | '503';

function ResponseExamples({ endpoint }: { endpoint: ServerEndpoint }) {
  const { t } = useTranslation('integration');
  const [selected, setSelected] = useState<ResponseTab>('200');

  const examples: Record<ResponseTab, unknown> = {
    '200': { data: endpoint.response },
    '422': validationErrorExample,
    '429': rateLimitedExample,
    '503': unavailableExample,
  };
  const tabs: ResponseTab[] = endpoint.mayBeUnavailable ? ['200', '422', '429', '503'] : ['200', '422', '429'];
  const active = tabs.includes(selected) ? selected : '200';

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto">
        <SegmentedControl
          label={t('server.response')}
          value={active}
          options={tabs.map((status) => ({ value: status, label: status }))}
          onChange={setSelected}
        />
      </div>
      <Text muted className="text-[13px]">
        <Rich text={t(`server.status.${active}`)} />
      </Text>
      <CodeBlock value={pretty(examples[active])} />
    </div>
  );
}

/** REST contract of a tool that runs on the API: route, payload, ready-to-copy calls and example responses. */
export function ServerIntegration({ toolId }: { toolId: string }) {
  const { t } = useTranslation('integration');
  const endpoint = serverEndpoints[toolId];
  const url = useMemo(() => (endpoint ? endpointUrl(window.location.origin, apiUrl, endpoint.path) : ''), [endpoint]);

  if (!endpoint) {
    return null;
  }

  const tabs: CodeTab<string>[] = serverLanguages.map((language) => ({
    id: language,
    label: languageLabels[language],
    // A tool with its own Laravel recipe (the e-mail check) replaces the plain client call.
    code: (language === 'laravel' && laravelSnippets[toolId]) || serverSnippet(language, endpoint, url),
  }));
  const fields = endpoint.fields.map((field) => ({
    ...field,
    description: t(`endpoints.${endpoint.id}.fields.${field.name}`),
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Text muted>
          <Rich text={t('server.intro')} />
        </Text>
        <div className="bg-paper-sunken flex flex-wrap items-center gap-x-3 gap-y-2 rounded-sm p-2 pl-3">
          <Badge tone="accent">POST</Badge>
          <code className="min-w-0 flex-1 font-mono text-[13px] break-all">{url}</code>
          <CopyButton value={url} variant="ghost" />
        </div>
        <Text muted className="text-[13px]">
          {t(`endpoints.${endpoint.id}.summary`)}
        </Text>
      </div>

      <Section title={t('server.request')}>
        <CodeTabs tabs={tabs} />
      </Section>

      <Section title={t('server.payload')}>
        <FieldTable rows={fields} />
        <p className="text-ink-subtle font-mono text-[11px]">Content-Type: application/json</p>
      </Section>

      <Section title={t('server.response')}>
        <ResponseExamples endpoint={endpoint} />
      </Section>

      <Section title={t('server.notes.title')}>
        <ul className="text-ink-muted flex list-disc flex-col gap-1.5 pl-5 text-[13px]">
          {toolId === 'email-auth-check' && (
            <li>
              <Rich text={t('server.notes.emailAuth')} />
            </li>
          )}
          <li>
            <Rich text={t('server.notes.anonymous')} />
          </li>
          <li>
            <Rich text={t('server.notes.rateLimit', { count: endpoint.perMinute })} />
          </li>
          <li>
            <Rich text={t('server.notes.locale')} />
          </li>
          <li>
            <Rich text={t('server.notes.wrapped')} />
          </li>
          {endpoint.thirdParty && (
            <li>
              <Rich text={t('server.notes.thirdParty')} />
            </li>
          )}
          <li>
            <Rich text={t('server.notes.tooling')} />
          </li>
        </ul>
      </Section>
    </div>
  );
}
