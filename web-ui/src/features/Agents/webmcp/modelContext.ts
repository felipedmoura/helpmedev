import type { JsonSchema } from '../contract';

/**
 * Types of the WebMCP API (W3C Web Machine Learning Community Group, Draft Community Group Report,
 * https://webmachinelearning.github.io/webmcp/). Only the members HelpMeDev uses are declared.
 */
export interface ModelContextToolAnnotations {
  readOnlyHint?: boolean;
  untrustedContentHint?: boolean;
}

export interface ToolExecuteCallbackOptions {
  signal?: AbortSignal;
}

export interface ModelContextTool {
  name: string;
  title?: string;
  description: string;
  inputSchema?: JsonSchema;
  outputSchema?: JsonSchema;
  annotations?: ModelContextToolAnnotations;
  /** Resolves to any JSON-serializable value; the browser stringifies it for the agent. */
  execute: (input: Record<string, unknown>, options?: ToolExecuteCallbackOptions) => Promise<unknown>;
}

export interface ModelContextRegisterToolOptions {
  /** Aborting unregisters the tool. */
  signal?: AbortSignal;
}

export interface ModelContext {
  registerTool: (tool: ModelContextTool, options?: ModelContextRegisterToolOptions) => unknown;
}

const isModelContext = (value: unknown): value is ModelContext =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { registerTool?: unknown }).registerTool === 'function';

/**
 * `document.modelContext` per the current draft. Early browser previews exposed the same object as
 * `navigator.modelContext`, so it is used as a fallback. Undefined when the browser has no WebMCP support.
 */
export function getModelContext(
  scope: { document?: unknown; navigator?: unknown } = globalThis,
): ModelContext | undefined {
  const fromDocument = (scope.document as { modelContext?: unknown } | undefined)?.modelContext;
  const fromNavigator = (scope.navigator as { modelContext?: unknown } | undefined)?.modelContext;

  if (isModelContext(fromDocument)) {
    return fromDocument;
  }

  return isModelContext(fromNavigator) ? fromNavigator : undefined;
}
