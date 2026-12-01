import { useCallback, useRef, useState } from 'react';

import { agentToolDescriptors } from '_features/Agents/catalog';
import { buildBindings, pageToolNames } from '_features/Agents/webmcp/bindings';
import { classifyClaudeError, createClaudeClient, type ClaudeErrorKind } from '_features/Ai/client';
import { useAiKey, useAiSettings } from '_state/useAiKey';
import type { TokenUsage } from '_utils/llm/pricing';

import {
  buildSystemPrompt,
  buildUserMessage,
  maskToolResult,
  newBoundary,
  prepareInput,
  type PreparedInput,
  type TaskKind,
} from './guardrails';
import { runAssistant, type AssistantTool, type StopCause } from './loop';

export type DisplayItem =
  | { kind: 'text'; text: string }
  | {
      kind: 'call';
      id: string;
      name: string;
      input: Record<string, unknown>;
      server: boolean;
      result?: { ok: boolean; declined: boolean; summary: string };
    };

export interface PendingCall {
  name: string;
  input: Record<string, unknown>;
}

export interface AssistantState {
  status: 'idle' | 'running' | 'done' | 'error';
  items: DisplayItem[];
  usage: TokenUsage;
  costUsd: number | null;
  steps: number;
  cause?: StopCause;
  error?: ClaudeErrorKind;
  /** The server tool call waiting for the person's decision. */
  pending: PendingCall | null;
  /** What was masked in the text that was sent. */
  prepared: PreparedInput | null;
}

const EMPTY: AssistantState = {
  status: 'idle',
  items: [],
  usage: { inputTokens: 0, outputTokens: 0 },
  costUsd: 0,
  steps: 0,
  pending: null,
  prepared: null,
};

const isPageTool = (name: string): boolean => (pageToolNames as readonly string[]).includes(name);

/** The tools Claude gets: every local tool, plus the network tools only if the person allowed them for the assistant. */
export function useAssistantTools(): AssistantTool[] {
  const { settings } = useAiSettings();
  const runtimeOf = new Map(agentToolDescriptors.map((tool) => [tool.name, tool.runtime]));

  return buildBindings({ serverTools: settings.networkTools, navigate: () => undefined })
    .filter((binding) => !isPageTool(binding.descriptor.name))
    .map((binding) => ({
      name: binding.descriptor.name,
      description: binding.descriptor.description,
      inputSchema: binding.descriptor.inputSchema,
      server: runtimeOf.get(binding.descriptor.name) === 'server',
      execute: binding.execute,
    }));
}

export function useAssistant() {
  const { key } = useAiKey();
  const { settings } = useAiSettings();
  const tools = useAssistantTools();
  const [state, setState] = useState<AssistantState>(EMPTY);
  const controller = useRef<AbortController | null>(null);
  const decision = useRef<((approved: boolean) => void) | null>(null);

  const decide = useCallback((approved: boolean) => {
    decision.current?.(approved);
    decision.current = null;
    setState((current) => ({ ...current, pending: null }));
  }, []);

  const stop = useCallback(() => {
    controller.current?.abort();
    decide(false);
  }, [decide]);

  const start = useCallback(
    async (kind: TaskKind, material: string) => {
      const prepared = await prepareInput(material, { redact: settings.redact });
      const boundary = newBoundary();
      const abort = new AbortController();

      controller.current = abort;
      setState({ ...EMPTY, status: 'running', prepared });

      try {
        const client = await createClaudeClient(key);
        const run = await runAssistant({
          client,
          model: settings.model,
          effort: 'medium',
          system: buildSystemPrompt(boundary),
          user: buildUserMessage(kind, prepared.text, boundary),
          tools,
          boundary,
          budgetUsd: settings.budgetUsd,
          ...(settings.redact ? { prepareResult: maskToolResult } : {}),
          signal: abort.signal,
          confirm: (call) =>
            new Promise<boolean>((resolve) => {
              decision.current = resolve;
              setState((current) => ({ ...current, pending: call }));
            }),
          onEvent: (event) => {
            setState((current) => {
              switch (event.type) {
                case 'text':
                  return { ...current, items: [...current.items, { kind: 'text', text: event.text }] };
                case 'tool_call':
                  return {
                    ...current,
                    items: [
                      ...current.items,
                      { kind: 'call', id: event.id, name: event.name, input: event.input, server: event.server },
                    ],
                  };
                case 'tool_result':
                  return {
                    ...current,
                    items: current.items.map((item) =>
                      item.kind === 'call' && item.id === event.id
                        ? { ...item, result: { ok: event.ok, declined: event.declined, summary: event.summary } }
                        : item,
                    ),
                  };
                case 'usage':
                  return { ...current, usage: event.usage, costUsd: event.costUsd, steps: event.steps };
              }
            });
          },
        });

        setState((current) => ({
          ...current,
          status: 'done',
          cause: run.cause,
          usage: run.usage,
          costUsd: run.costUsd,
          steps: run.steps,
          pending: null,
        }));
      } catch (error) {
        setState((current) => ({ ...current, status: 'error', error: 'other', pending: null }));
        void classifyClaudeError(error).then((kind) => {
          setState((current) => ({ ...current, error: kind }));
        });
      }
    },
    [key, settings.model, settings.redact, settings.budgetUsd, tools],
  );

  const reset = useCallback(() => {
    stop();
    setState(EMPTY);
  }, [stop]);

  return {
    state,
    start,
    stop,
    decide,
    reset,
    hasKey: key !== '',
    toolCount: tools.length,
    serverToolsOn: tools.some((tool) => tool.server),
  };
}
