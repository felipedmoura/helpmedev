import Anthropic from '@anthropic-ai/sdk';

import { LATENCY_HEADER } from '../cassette.ts';
import type { Provider, Session, StopReason, ToolSpec, Turn } from '../types.ts';

export interface AnthropicOptions {
  model: string;
  /** `output_config.effort`; omitted when unset so each model keeps its own default. */
  effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
  /** Send tools with `strict: true` (arguments are guaranteed to match the schema). */
  strict?: boolean;
  fetch?: typeof fetch;
  /** Another Messages API endpoint (a gateway, or a local stub in tests). */
  baseURL?: string;
  /** Replaying recorded responses: no credentials are needed or read. */
  replay?: boolean;
}

/**
 * Claude through the Messages API with a manual tool loop. No server-side fallbacks on purpose: the benchmark
 * measures one model, and a refusal is a result, not something to route around.
 */
export function anthropicProvider(options: AnthropicOptions): Provider {
  // Credentials come from the environment (ANTHROPIC_API_KEY or an `ant auth login` profile); none in replay mode.
  const client = new Anthropic({
    ...(options.fetch ? { fetch: options.fetch } : {}),
    ...(options.replay ? { apiKey: 'replay' } : {}),
    ...(options.baseURL ? { baseURL: options.baseURL } : {}),
    maxRetries: 4,
  });

  const toTools = (tools: readonly ToolSpec[]): Anthropic.Tool[] =>
    tools.map((tool, index) => ({
      name: tool.name,
      description: tool.description,
      input_schema: tool.inputSchema as Anthropic.Tool.InputSchema,
      ...(options.strict ? { strict: true } : {}),
      // The tool list is identical for every task: cache it once and pay ~5% of the input price afterwards.
      ...(index === tools.length - 1 ? { cache_control: { type: 'ephemeral' as const } } : {}),
    }));

  const base = (system: string, tools: readonly ToolSpec[]) => ({
    model: options.model,
    system,
    tools: toTools(tools),
    ...(options.effort ? { output_config: { effort: options.effort } } : {}),
  });

  return {
    id: `anthropic:${options.model}${options.effort ? `@${options.effort}` : ''}${options.strict ? '+strict' : ''}`,
    model: options.model,

    async countTokens(system, tools, prompt) {
      const { model, system: systemPrompt, tools: toolList } = base(system, tools);
      const result = await client.messages.countTokens({
        model,
        system: systemPrompt,
        tools: toolList,
        messages: [{ role: 'user', content: prompt }],
      });

      return result.input_tokens;
    },

    start(system, tools): Session {
      const params = base(system, tools);
      const messages: Anthropic.MessageParam[] = [];

      return {
        async send(message) {
          messages.push(
            'text' in message
              ? { role: 'user', content: message.text }
              : {
                  role: 'user',
                  content: message.toolResults.map((result) => ({
                    type: 'tool_result' as const,
                    tool_use_id: result.id,
                    content: result.content,
                    is_error: result.isError,
                  })),
                },
          );

          const started = performance.now();
          const { data, response } = await client.messages
            .create({ ...params, max_tokens: 16000, tool_choice: { type: 'auto' }, messages })
            .withResponse();
          const latencyMs = Number(response.headers.get(LATENCY_HEADER) ?? Math.round(performance.now() - started));

          // Thinking blocks go back unchanged with the rest of the content.
          messages.push({ role: 'assistant', content: data.content });

          const turn: Turn = {
            text: data.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('\n'),
            toolCalls: data.content.flatMap((block) =>
              block.type === 'tool_use' ? [{ id: block.id, name: block.name, args: asRecord(block.input) }] : [],
            ),
            stop: stopReason(data.stop_reason),
            usage: {
              inputTokens: data.usage.input_tokens,
              outputTokens: data.usage.output_tokens,
              cacheReadTokens: data.usage.cache_read_input_tokens ?? 0,
              cacheWriteTokens: data.usage.cache_creation_input_tokens ?? 0,
            },
            latencyMs,
          };

          return turn;
        },
      };
    },
  };
}

function stopReason(reason: Anthropic.Message['stop_reason']): StopReason {
  switch (reason) {
    case 'end_turn':
    case 'stop_sequence':
      return 'end';
    case 'tool_use':
      return 'tool_use';
    case 'max_tokens':
      return 'max_tokens';
    case 'refusal':
      return 'refusal';
    default:
      return 'other';
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}
