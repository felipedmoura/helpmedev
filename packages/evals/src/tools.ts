import { readFileSync } from 'node:fs';

import { agentToolDescriptors, agentTools, executeAgentTool, validateInput, type AgentToolDescriptor } from '@helpmedev/core';

import type { Task, ToolSpec } from './types.ts';

const defaultFixtures = JSON.parse(readFileSync(new URL('../datasets/fixtures.json', import.meta.url), 'utf8')) as Record<
  string,
  unknown
>;

/** Same text the MCP servers send, so the benchmark measures what real agents see. */
export function toolSpecs(descriptors: readonly AgentToolDescriptor[] = agentToolDescriptors): ToolSpec[] {
  return descriptors.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema as unknown as Record<string, unknown>,
  }));
}

export function findDescriptor(name: string): AgentToolDescriptor | undefined {
  return agentToolDescriptors.find((tool) => tool.name === name);
}

export function argsAreValid(name: string, args: Record<string, unknown> | null): boolean {
  const tool = findDescriptor(name);

  return Boolean(tool && args && validateInput(tool.inputSchema, args).ok);
}

export interface Execution {
  ok: boolean;
  /** The envelope as JSON, exactly what the model gets back. */
  content: string;
}

/**
 * Runs a call the way the MCP server would: local tools for real, server tools from recorded fixtures
 * (never against production), both wrapped in the same `{ ok, tool, data | error }` envelope.
 */
export async function executeCall(task: Task, name: string, args: Record<string, unknown> | null): Promise<Execution> {
  if (args === null) {
    return envelope(false, name, { code: 'invalid_input', message: 'The arguments are not valid JSON.' });
  }

  const tool = findDescriptor(name);

  if (tool?.runtime === 'server') {
    const validation = validateInput(tool.inputSchema, args);

    if (!validation.ok) {
      return envelope(false, name, { code: 'invalid_input', message: 'The input does not match the tool input schema.', details: validation.errors });
    }

    const fixture = task.fixtures?.[name] ?? defaultFixtures[name];

    return fixture === undefined
      ? envelope(false, name, { code: 'unavailable', message: 'No recorded response for this tool.' })
      : envelope(true, name, fixture);
  }

  const result = await executeAgentTool(agentTools, name, args);

  return { ok: result.ok, content: JSON.stringify(result) };
}

function envelope(ok: boolean, tool: string, payload: unknown): Execution {
  return { ok, content: JSON.stringify(ok ? { ok, tool, data: payload } : { ok, tool, error: payload }) };
}
