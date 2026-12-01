import { useMemo, useState, type ReactNode } from 'react';
import { Braces, Globe, Laptop, ShieldCheck, Terminal, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { apiUrl } from '_config';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { toolNamespace } from '_features/Tools/types';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { toolPath } from '_hooks/app/links';
import { Container } from '_layout/page';
import { useAgentSettings } from '_state/useAgentSettings';
import { Badge, Button, Checkbox, Code, CopyButton, Eyebrow, Heading, SegmentedControl, Text } from '_ui';

import { agentToolDescriptors } from './catalog';
import { claudeCodeCommands, localMcpConfig, remoteMcpConfig, remoteMcpUrl } from './connect';
import { AgentToolGroup, type AgentToolDescriptor } from './contract';
import { clearAgentActivity, useAgentActivity } from './webmcp/activity';
import { pageToolNames } from './webmcp/bindings';
import { useWebMcpStatus } from './webmcp/status';

type GroupFilter = AgentToolGroup | 'all';

const groups = Object.values(AgentToolGroup);

function Snippet({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <Eyebrow>{label}</Eyebrow>
        <CopyButton value={value} variant="ghost" />
      </div>
      {/* Focusable so keyboard users can scroll long lines. */}
      <pre
        tabIndex={0}
        className="bg-paper-sunken focus-visible:ring-accent/40 scroll-clean overflow-x-auto rounded-sm p-3 font-mono text-xs leading-5 focus-visible:ring-4 focus-visible:outline-none"
      >
        <code>{value}</code>
      </pre>
    </div>
  );
}

function Channel({
  icon: Icon,
  title,
  body,
  children,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <section className="bg-paper-raised flex min-w-0 flex-col gap-3 rounded-md p-5">
      <div className="flex items-center gap-2.5">
        <Icon aria-hidden className="text-accent-ink size-4.5 shrink-0" />
        <Heading level={3}>{title}</Heading>
      </div>
      <Text muted className="text-sm">
        {body}
      </Text>
      {children}
    </section>
  );
}

function ToolRow({ tool }: { tool: AgentToolDescriptor }) {
  const { t } = useTranslation();
  const example = tool.examples[0];

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <code className="text-ink font-mono text-sm font-semibold">{tool.name}</code>
        <Badge tone={tool.runtime === 'local' ? 'ok' : 'warn'}>
          {t(`processing.${tool.runtime === 'local' ? ToolProcessing.Client : ToolProcessing.Server}.label`)}
        </Badge>
        <Link
          to={tool.webToolId ? toolPath(tool.webToolId) : (tool.webPath ?? '/')}
          className="text-ink-muted hover:text-ink text-sm underline-offset-4 hover:underline"
        >
          {tool.webToolId ? t('name', { ns: toolNamespace(tool.webToolId) }) : t('resources.sections.discover.name')}
        </Link>
      </div>
      <details className="group">
        <summary className="text-ink-subtle hover:text-ink cursor-pointer font-mono text-xs select-none">
          {t('agents.catalog.details')}
        </summary>
        <div className="mt-2 grid gap-3 lg:grid-cols-2">
          <Snippet label={t('agents.catalog.inputSchema')} value={JSON.stringify(tool.inputSchema, null, 2)} />
          {example && (
            <Snippet
              label={t('agents.catalog.example')}
              value={JSON.stringify({ name: tool.name, arguments: example.input }, null, 2)}
            />
          )}
        </div>
      </details>
    </li>
  );
}

function WebMcpPanel() {
  const { t, i18n } = useTranslation();
  const { settings, update } = useAgentSettings();
  const status = useWebMcpStatus();
  const activity = useAgentActivity();
  const time = useMemo(
    () => new Intl.DateTimeFormat(i18n.resolvedLanguage, { timeStyle: 'medium' }),
    [i18n.resolvedLanguage],
  );

  return (
    <section aria-labelledby="agents-browser" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Heading level={2} id="agents-browser">
          {t('agents.browser.title')}
        </Heading>
        <Badge tone={status.supported ? 'ok' : 'muted'}>
          {status.supported ? t('agents.browser.supported') : t('agents.browser.unsupported')}
        </Badge>
        {status.supported && settings.enabled && (
          <Badge tone="accent">{t('agents.browser.registered', { count: status.registered.length })}</Badge>
        )}
      </div>
      <Text muted className="max-w-3xl">
        {status.supported ? t('agents.browser.bodySupported') : t('agents.browser.bodyUnsupported')}
      </Text>
      <div className="flex flex-col gap-2">
        <Checkbox
          label={t('agents.browser.allow')}
          checked={settings.enabled}
          onChange={(event) => {
            update({ enabled: event.target.checked });
          }}
        />
        <Checkbox
          label={t('agents.browser.allowServer')}
          checked={settings.serverTools}
          disabled={!settings.enabled}
          onChange={(event) => {
            update({ serverTools: event.target.checked });
          }}
        />
        <Text muted className="text-sm">
          {settings.serverTools ? t('agents.browser.serverOn') : t('agents.browser.serverOff')}
        </Text>
        {status.failed.length > 0 && (
          <Text className="text-warn text-sm">{t('agents.browser.failed', { tools: status.failed.join(', ') })}</Text>
        )}
      </div>

      <div id="activity" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <Heading level={3} id="agents-activity">
            {t('agents.activity.title')}
          </Heading>
          {activity.length > 0 && (
            <Button size="sm" variant="ghost" onClick={clearAgentActivity}>
              {t('agents.activity.clear')}
            </Button>
          )}
        </div>
        {activity.length === 0 ? (
          <Text muted className="bg-paper-sunken rounded-md px-4 py-3 text-sm">
            {t('agents.activity.empty')}
          </Text>
        ) : (
          <ol
            aria-live="polite"
            aria-labelledby="agents-activity"
            className="bg-paper-raised divide-line divide-y rounded-md"
          >
            {activity.map((entry) => (
              <li
                key={`${String(entry.at)}-${entry.tool}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 font-mono text-xs"
              >
                <time dateTime={new Date(entry.at).toISOString()} className="text-ink-subtle w-20">
                  {time.format(entry.at)}
                </time>
                <span className="text-ink flex-1">{entry.tool}</span>
                <Badge tone={entry.ok ? 'ok' : 'danger'}>
                  {entry.ok ? t('agents.activity.ok') : (entry.code ?? t('agents.activity.failed'))}
                </Badge>
                <span className="text-ink-subtle">{t('agents.activity.duration', { ms: entry.durationMs })}</span>
              </li>
            ))}
          </ol>
        )}
        <Text muted className="text-xs">
          {t('agents.activity.note')}
        </Text>
      </div>
    </section>
  );
}

export function AgentsPage() {
  const { t } = useTranslation();
  const [group, setGroup] = useState<GroupFilter>('all');
  const mcpUrl = remoteMcpUrl(window.location.origin, apiUrl);
  const visible = agentToolDescriptors.filter((tool) => group === 'all' || tool.group === group);
  const localCount = agentToolDescriptors.filter((tool) => tool.runtime === 'local').length;

  useDocumentTitle(t('agents.title'));

  return (
    <Container className="flex flex-col gap-10 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <Eyebrow>{t('agents.eyebrow')}</Eyebrow>
        <Heading level={1}>{t('agents.title')}</Heading>
        <Text muted className="max-w-2xl">
          {t('agents.summary', { count: agentToolDescriptors.length, local: localCount })}
        </Text>
      </header>

      <section aria-labelledby="agents-connect" className="flex flex-col gap-4">
        <Heading level={2} id="agents-connect">
          {t('agents.connect.title')}
        </Heading>
        <div className="grid gap-4 lg:grid-cols-3">
          <Channel
            icon={Globe}
            title={t('agents.connect.webmcpTitle')}
            body={t('agents.connect.webmcpBody', { tools: pageToolNames.join(', ') })}
          />
          <Channel icon={Laptop} title={t('agents.connect.localTitle')} body={t('agents.connect.localBody')}>
            <Snippet label={t('agents.connect.config')} value={localMcpConfig()} />
          </Channel>
          <Channel icon={Terminal} title={t('agents.connect.remoteTitle')} body={t('agents.connect.remoteBody')}>
            <Snippet label={t('agents.connect.config')} value={remoteMcpConfig(mcpUrl)} />
          </Channel>
        </div>
        <Snippet label={t('agents.connect.claudeCode')} value={claudeCodeCommands(mcpUrl)} />
      </section>

      <WebMcpPanel />

      <section aria-labelledby="agents-catalog" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <Heading level={2} id="agents-catalog">
              {t('agents.catalog.title')}
            </Heading>
            <Text muted className="text-sm">
              {t('agents.catalog.body')}
            </Text>
          </div>
          <SegmentedControl
            label={t('agents.catalog.filter')}
            value={group}
            onChange={setGroup}
            options={[
              { value: 'all', label: t('agents.groups.all') },
              ...groups.map((value) => ({ value, label: t(`agents.groups.${value}`) })),
            ]}
          />
        </div>
        <ul className="bg-paper-raised divide-line divide-y rounded-md">
          {visible.map((tool) => (
            <ToolRow key={tool.name} tool={tool} />
          ))}
        </ul>
      </section>

      <section aria-labelledby="agents-machine" className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <Braces aria-hidden className="text-accent-ink size-4.5" />
            <Heading level={2} id="agents-machine">
              {t('agents.machine.title')}
            </Heading>
          </div>
          <Text muted className="text-sm">
            {t('agents.machine.body')}
          </Text>
          <ul className="flex flex-col gap-1.5 text-sm">
            <li>
              <a href="/agent-tools.json" className="text-accent-ink font-mono underline-offset-4 hover:underline">
                /agent-tools.json
              </a>{' '}
              <span className="text-ink-muted">— {t('agents.machine.catalog')}</span>
            </li>
            <li>
              <a href="/llms.txt" className="text-accent-ink font-mono underline-offset-4 hover:underline">
                /llms.txt
              </a>{' '}
              <span className="text-ink-muted">— {t('agents.machine.llms')}</span>
            </li>
            <li>
              <Code>POST {mcpUrl}</Code> <span className="text-ink-muted">— {t('agents.machine.mcp')}</span>
            </li>
          </ul>
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck aria-hidden className="text-accent-ink size-4.5" />
            <Heading level={2}>{t('agents.safety.title')}</Heading>
          </div>
          <ul className="text-ink-muted flex list-disc flex-col gap-1.5 pl-5 text-sm">
            <li>{t('agents.safety.readOnly')}</li>
            <li>{t('agents.safety.leastPrivilege')}</li>
            <li>{t('agents.safety.untrusted')}</li>
            <li>{t('agents.safety.limits')}</li>
            <li>{t('agents.safety.noAccounts')}</li>
          </ul>
        </div>
      </section>
    </Container>
  );
}
