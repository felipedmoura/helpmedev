import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { agentToolDescriptors, localAgentTools } from '_features/Agents/catalog';
import type { AgentToolDescriptor } from '_features/Agents/contract';
import { executeAgentTool } from '_features/Agents/execute';
import { Alert, Code, Text } from '_ui';

import { laravelSnippets } from './laravel';
import { CodeBlock, CodeTabs, FieldTable, Rich, Section, type CodeTab } from './parts';
import { localLabels, localSnippet, pretty, schemaType } from './snippets';

function useExampleResult(tool: AgentToolDescriptor, input: unknown): string | null {
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    let current = true;

    void executeAgentTool(localAgentTools, tool.name, input).then((envelope) => {
      if (current) {
        setResult(pretty(envelope));
      }
    });

    return () => {
      current = false;
    };
  }, [tool.name, input]);

  return result;
}

function AgentToolIntegration({ tool, laravel }: { tool: AgentToolDescriptor; laravel: string | undefined }) {
  const { t } = useTranslation('integration');
  const input = tool.examples[0]?.input ?? {};
  const result = useExampleResult(tool, input);
  const required = new Set(tool.inputSchema.required);

  const rows = Object.entries(tool.inputSchema.properties).map(([name, schema]) => ({
    name,
    type: schemaType(schema),
    required: required.has(name),
    description: schema.description ?? '',
  }));
  const tabs: CodeTab<string>[] = [
    { id: 'cli', label: localLabels.cli, code: localSnippet('cli', tool, input) },
    { id: 'node', label: localLabels.node, code: localSnippet('node', tool, input) },
    { id: 'mcp', label: localLabels.mcp, code: localSnippet('mcp', tool, input) },
    ...(laravel ? [{ id: 'laravel', label: localLabels.laravel, code: laravel }] : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Text>
          <Code>{tool.name}</Code>
        </Text>
        <Text muted className="text-[13px]">
          {tool.description}
        </Text>
      </div>

      <Section title={t('local.call')}>
        <CodeTabs tabs={tabs} />
        <p className="text-ink-subtle text-xs">
          <Rich text={t('local.unpublished')} />
        </p>
      </Section>

      {rows.length > 0 && (
        <Section title={t('local.input')}>
          <FieldTable rows={rows} />
        </Section>
      )}

      <Section title={t('local.output')}>
        <CodeBlock value={result ?? t('local.running')} />
        <p className="text-ink-subtle text-xs">
          <Rich text={t('local.envelope')} />
        </p>
      </Section>
    </div>
  );
}

/** Integration of a tool that runs in the browser: the agent tool (CLI, Node, MCP) and the Laravel package. */
export default function LocalIntegration({ toolId }: { toolId: string }) {
  const { t } = useTranslation('integration');
  const tools = useMemo(() => agentToolDescriptors.filter((tool) => tool.webToolId === toolId), [toolId]);
  const laravel = laravelSnippets[toolId];

  if (tools.length === 0 && laravel) {
    return (
      <div className="flex flex-col gap-4">
        <Text muted>
          <Rich text={t('laravel.browserNote')} />
        </Text>
        <CodeBlock value={laravel} />
        <Text muted className="text-[13px]">
          <Rich text={t('laravel.intro')} />
        </Text>
      </div>
    );
  }

  if (tools.length === 0) {
    return (
      <Alert tone="info">
        <Rich text={t('browser.intro')} />{' '}
        <Link to="/agents" className="underline underline-offset-4">
          {t('browser.guide')}
        </Link>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Text muted>
        <Rich text={t('local.intro')} />
      </Text>
      {tools.map((tool) => (
        <AgentToolIntegration key={tool.name} tool={tool} laravel={laravel} />
      ))}
    </div>
  );
}
