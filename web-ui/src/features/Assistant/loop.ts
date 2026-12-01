import type Anthropic from '@anthropic-ai/sdk';

import type { AgentCallResult } from '_features/Agents/contract';
import { estimateCost, findModelPrice, type TokenUsage } from '_utils/llm/pricing';

import { spotlight } from './guardrails';

/** What the loop needs of a tool: how Claude sees it and how this page runs it. */
export interface AssistantTool {
  name: string;
  description: string;
  inputSchema: object;
  /** The tool sends its input to the HelpMeDev server: the person must approve each call. */
  server: boolean;
  execute: (input: Record<string, unknown>) => Promise<AgentCallResult>;
}

export type AssistantEvent =
  | { type: 'text'; text: string }
  | { type: 'tool_call'; id: string; name: string; input: Record<string, unknown>; server: boolean }
  | { type: 'tool_result'; id: string; name: string; ok: boolean; declined: boolean; summary: string }
  | { type: 'usage'; usage: TokenUsage; costUsd: number | null; steps: number };

export type StopCause = 'done' | 'budget' | 'steps' | 'refusal' | 'max_tokens' | 'aborted';

export interface AssistantRun {
  cause: StopCause;
  usage: TokenUsage;
  costUsd: number | null;
  steps: number;
  /** The full conversation, thinking blocks included, ready to continue from. */
  messages: Anthropic.MessageParam[];
}

export interface AssistantOptions {
  client: Pick<Anthropic, 'messages'>;
  model: string;
  effort?: 'low' | 'medium' | 'high';
  system: string;
  user: string;
  tools: readonly AssistantTool[];
  /** Random id of the data delimiter; server tool results are wrapped with it. */
  boundary: string;
  /** Spending ceiling in USD: no new request starts once estimated spend reaches it. */
  budgetUsd: number;
  maxSteps?: number;
  /** Applied to every tool result before the model sees it (masking); identity when absent. */
  prepareResult?: (text: string) => string;
  /** Asked before every server tool call; resolve false to decline it. */
  confirm: (call: { name: string; input: Record<string, unknown> }) => Promise<boolean>;
  onEvent?: (event: AssistantEvent) => void;
  signal?: AbortSignal;
}

export const MAX_STEPS = 8;
const MAX_TOKENS = 8000;
/** Longest tool result handed to the model, in characters. */
const MAX_RESULT_CHARS = 20_000;

function addUsage(total: TokenUsage, response: Anthropic.Message): void {
  total.inputTokens += response.usage.input_tokens;
  total.outputTokens += response.usage.output_tokens;
  total.cacheReadTokens = (total.cacheReadTokens ?? 0) + (response.usage.cache_read_input_tokens ?? 0);
  total.cacheWriteTokens = (total.cacheWriteTokens ?? 0) + (response.usage.cache_creation_input_tokens ?? 0);
}

function summarize(result: AgentCallResult): string {
  return result.ok ? Object.keys(result.data).join(', ') : `${result.error.code}: ${result.error.message}`;
}

/**
 * Runs the conversation until Claude answers, a limit stops it, or the person aborts. Local tools run on this page;
 * server tools wait for approval. Results of server tools are third-party data and reach the model delimited.
 */
export async function runAssistant(options: AssistantOptions): Promise<AssistantRun> {
  const price = findModelPrice(options.model);
  const usage: TokenUsage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: options.user }];
  const byName = new Map(options.tools.map((tool) => [tool.name, tool]));
  const tools: Anthropic.Tool[] = options.tools.map((tool, index) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.inputSchema as Anthropic.Tool.InputSchema,
    // The tool list and the system prompt are identical on every step: cache them after the first request.
    ...(index === options.tools.length - 1 ? { cache_control: { type: 'ephemeral' as const } } : {}),
  }));
  const maxSteps = options.maxSteps ?? MAX_STEPS;
  let steps = 0;

  const finish = (cause: StopCause): AssistantRun => ({
    cause,
    usage,
    costUsd: estimateCost(usage, price),
    steps,
    messages,
  });

  while (steps < maxSteps) {
    if (options.signal?.aborted) {
      return finish('aborted');
    }

    if ((estimateCost(usage, price) ?? 0) >= options.budgetUsd) {
      return finish('budget');
    }

    let response: Anthropic.Message;

    try {
      response = await options.client.messages.create(
        {
          model: options.model,
          max_tokens: MAX_TOKENS,
          system: [{ type: 'text', text: options.system, cache_control: { type: 'ephemeral' } }],
          tools,
          tool_choice: { type: 'auto' },
          messages,
          ...(options.effort ? { output_config: { effort: options.effort } } : {}),
        },
        options.signal ? { signal: options.signal } : undefined,
      );
    } catch (error) {
      if (options.signal?.aborted) {
        return finish('aborted');
      }

      throw error;
    }

    steps++;
    addUsage(usage, response);
    options.onEvent?.({ type: 'usage', usage: { ...usage }, costUsd: estimateCost(usage, price), steps });

    // Thinking blocks go back unchanged with the rest of the content.
    messages.push({ role: 'assistant', content: response.content });

    const text = response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('\n');

    if (text) {
      options.onEvent?.({ type: 'text', text });
    }

    if (response.stop_reason === 'refusal') {
      return finish('refusal');
    }

    if (response.stop_reason === 'max_tokens') {
      return finish('max_tokens');
    }

    const calls = response.content.filter((block): block is Anthropic.ToolUseBlock => block.type === 'tool_use');

    if (calls.length === 0) {
      return finish('done');
    }

    const results: Anthropic.ToolResultBlockParam[] = [];

    for (const call of calls) {
      const tool = byName.get(call.name);
      const input =
        call.input !== null && typeof call.input === 'object' && !Array.isArray(call.input)
          ? (call.input as Record<string, unknown>)
          : {};

      options.onEvent?.({ type: 'tool_call', id: call.id, name: call.name, input, server: tool?.server ?? false });

      if (!tool) {
        results.push({
          type: 'tool_result',
          tool_use_id: call.id,
          is_error: true,
          content: JSON.stringify({
            ok: false,
            error: {
              code: 'unknown_tool',
              message: `There is no tool named "${call.name}".`,
              hint: 'Use one of the tools you were given.',
            },
          }),
        });
        options.onEvent?.({
          type: 'tool_result',
          id: call.id,
          name: call.name,
          ok: false,
          declined: false,
          summary: 'unknown tool',
        });
        continue;
      }

      if (tool.server && !(await options.confirm({ name: tool.name, input }))) {
        results.push({
          type: 'tool_result',
          tool_use_id: call.id,
          is_error: true,
          content: JSON.stringify({
            ok: false,
            error: {
              code: 'declined',
              message: 'The person declined this call.',
              hint: 'Do not retry it; continue with what you have, or ask the person.',
            },
          }),
        });
        options.onEvent?.({
          type: 'tool_result',
          id: call.id,
          name: call.name,
          ok: false,
          declined: true,
          summary: 'declined',
        });
        continue;
      }

      const result = await tool.execute(input);
      const json = (options.prepareResult ?? ((text: string) => text))(JSON.stringify(result));
      const body = json.length > MAX_RESULT_CHARS ? `${json.slice(0, MAX_RESULT_CHARS)}… [truncated]` : json;

      results.push({
        type: 'tool_result',
        tool_use_id: call.id,
        is_error: !result.ok,
        // Every result is data: network tools return third-party content, and local tools transform the pasted text,
        // which may itself be hostile (a decoded payload can carry instructions the input scan could not see).
        content: spotlight(body, options.boundary, `tool ${tool.name}`),
      });
      options.onEvent?.({
        type: 'tool_result',
        id: call.id,
        name: call.name,
        ok: result.ok,
        declined: false,
        summary: summarize(result),
      });
    }

    messages.push({ role: 'user', content: results });
  }

  return finish('steps');
}
