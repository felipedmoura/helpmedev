import type { AgentCallResult, AgentToolDescriptor } from '../contract';

import type { ModelContext } from './modelContext';

/** A tool as WebMCP sees it: the public descriptor plus how this page executes it. */
export interface AgentToolBinding {
  descriptor: Pick<AgentToolDescriptor, 'name' | 'title' | 'description' | 'inputSchema' | 'annotations'>;
  execute: (input: Record<string, unknown>) => Promise<AgentCallResult>;
}

/** What the page remembers about a call (never the input or the output: they may hold secrets). */
export interface AgentActivity {
  tool: string;
  /** Epoch milliseconds. */
  at: number;
  ok: boolean;
  code?: string;
  durationMs: number;
}

const ENVELOPE =
  ' Answers {"ok":true,"data":{…}} or {"ok":false,"error":{"code","message","hint","details"}}; on failure follow error.hint.';

/**
 * Registers every binding with `document.modelContext`. Aborting `signal` unregisters them (WebMCP draft); legacy
 * previews that return `{ unregister() }` are unregistered the same way. Registration failures (a duplicate name
 * from another script, an unsupported schema) are reported through `onError` and never break the page.
 */
export function registerWebMcpTools(
  context: ModelContext,
  bindings: readonly AgentToolBinding[],
  {
    signal,
    onActivity,
    onError,
  }: {
    signal: AbortSignal;
    onActivity: (activity: AgentActivity) => void;
    onError?: (tool: string, error: unknown) => void;
  },
): void {
  for (const binding of bindings) {
    const { name, title, description, inputSchema, annotations } = binding.descriptor;

    try {
      const handle: unknown = context.registerTool(
        {
          name,
          title,
          description: description + ENVELOPE,
          inputSchema,
          annotations: {
            readOnlyHint: annotations.readOnlyHint,
            untrustedContentHint: annotations.untrustedContentHint ?? false,
          },
          execute: async (input) => {
            const started = performance.now();
            const result = await binding.execute(input);

            onActivity({
              tool: name,
              at: Date.now(),
              ok: result.ok,
              ...(result.ok ? {} : { code: result.error.code }),
              durationMs: Math.round(performance.now() - started),
            });

            return result;
          },
        },
        { signal },
      );

      if (handle instanceof Promise) {
        handle.catch((error: unknown) => {
          if (!signal.aborted) {
            onError?.(name, error);
          }
        });
      } else if (typeof (handle as { unregister?: unknown } | undefined)?.unregister === 'function') {
        signal.addEventListener('abort', () => {
          (handle as { unregister: () => void }).unregister();
        });
      }
    } catch (error) {
      onError?.(name, error);
    }
  }
}
