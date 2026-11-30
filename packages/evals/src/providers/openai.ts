import OpenAI from 'openai';

import { LATENCY_HEADER } from '../cassette.ts';
import type { Provider, Session, StopReason, ToolSpec, Turn } from '../types.ts';

export interface OpenAiCompatibleOptions {
  model: string;
  /** Any OpenAI-compatible endpoint: OpenAI (default), Ollama (`http://localhost:11434/v1`), OpenRouter, vLLM… */
  baseURL?: string;
  /** Label used in the provider id, e.g. `ollama`. */
  label?: string;
  strict?: boolean;
  fetch?: typeof fetch;
  replay?: boolean;
}

/** Chat Completions with function tools, the common denominator of OpenAI-compatible servers. */
export function openAiCompatibleProvider(options: OpenAiCompatibleOptions): Provider {
  const client = new OpenAI({
    ...(options.baseURL ? { baseURL: options.baseURL } : {}),
    // Local servers (Ollama) need no key; the SDK still requires a value.
    apiKey: options.replay ? 'replay' : (process.env.OPENAI_API_KEY ?? 'not-needed'),
    ...(options.fetch ? { fetch: options.fetch } : {}),
    maxRetries: 4,
  });

  const toTools = (tools: readonly ToolSpec[]): OpenAI.Chat.ChatCompletionTool[] =>
    tools.map((tool) => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.inputSchema,
        ...(options.strict ? { strict: true } : {}),
      },
    }));

  return {
    id: `${options.label ?? 'openai'}:${options.model}${options.strict ? '+strict' : ''}`,
    model: options.model,

    start(system, tools): Session {
      const toolList = toTools(tools);
      const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [{ role: 'system', content: system }];

      return {
        async send(message) {
          if ('text' in message) {
            messages.push({ role: 'user', content: message.text });
          } else {
            for (const result of message.toolResults) {
              messages.push({ role: 'tool', tool_call_id: result.id, content: result.content });
            }
          }

          const started = performance.now();
          const { data, response } = await client.chat.completions
            .create({ model: options.model, messages, tools: toolList, tool_choice: 'auto' })
            .withResponse();
          const latencyMs = Number(response.headers.get(LATENCY_HEADER) ?? Math.round(performance.now() - started));
          const choice = data.choices[0];

          if (!choice) {
            throw new Error('The response has no choices.');
          }

          messages.push(choice.message);

          const cached = data.usage?.prompt_tokens_details?.cached_tokens ?? 0;
          const turn: Turn = {
            text: choice.message.content ?? '',
            toolCalls: (choice.message.tool_calls ?? []).flatMap((call) =>
              call.type === 'function' ? [{ id: call.id, name: call.function.name, args: parseArgs(call.function.arguments) }] : [],
            ),
            stop: stopReason(choice.finish_reason),
            usage: {
              inputTokens: (data.usage?.prompt_tokens ?? 0) - cached,
              outputTokens: data.usage?.completion_tokens ?? 0,
              cacheReadTokens: cached,
              cacheWriteTokens: 0,
            },
            latencyMs,
          };

          return turn;
        },
      };
    },
  };
}

function stopReason(reason: string | null | undefined): StopReason {
  switch (reason) {
    case 'stop':
      return 'end';
    case 'tool_calls':
      return 'tool_use';
    case 'length':
      return 'max_tokens';
    case 'content_filter':
      return 'refusal';
    default:
      return 'other';
  }
}

function parseArgs(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text || '{}');

    return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
