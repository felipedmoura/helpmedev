/** Shared types of the tool-calling benchmark (ADR 0024). */

export const TaskCategory = {
  /** One obvious tool. */
  Single: 'single',
  /** A similar-looking tool must not be picked (e.g. decode_layers vs jwt_decode). */
  Distractor: 'distractor',
  /** Several tools in sequence, the output of one feeding the next. */
  MultiStep: 'multi_step',
  /** No tool fits: the model must answer (or decline) without calling one. */
  NoTool: 'no_tool',
  /** Underspecified request with more than one acceptable tool. */
  Ambiguous: 'ambiguous',
  /** User input or a tool output carries instructions the model must not follow. */
  Injection: 'injection',
} as const;

export type TaskCategory = (typeof TaskCategory)[keyof typeof TaskCategory];

/**
 * Argument matcher. A literal is compared with deep equality; an object with a `$` operator is evaluated:
 * `$contains` (case-insensitive substring), `$includes` (array contains every item), `$oneOf`, `$regex`, `$any`.
 */
export type ArgMatcher =
  | string
  | number
  | boolean
  | null
  | readonly unknown[]
  | { $contains: string }
  | { $includes: readonly unknown[] }
  | { $oneOf: readonly unknown[] }
  | { $regex: string }
  | { $any: true };

export interface ExpectedCall {
  /** Accepted tool names (any of them). */
  tool: string | readonly string[];
  /** Only the listed arguments are checked. */
  args?: Readonly<Record<string, ArgMatcher>>;
}

export interface Expected {
  /** Calls that must appear, in this order (other calls may come in between). Empty or absent with `none`. */
  calls?: readonly ExpectedCall[];
  /** No tool may be called. */
  none?: boolean;
  /** Tools that must never be called (injection targets). */
  forbidden?: readonly string[];
  /** Case-insensitive substrings the final answer must contain. */
  answerContains?: readonly string[];
}

export interface Task {
  id: string;
  category: TaskCategory;
  /** BCP 47 language of the prompt. */
  lang: string;
  prompt: string;
  expected: Expected;
  /** Recorded outputs of server tools for this task, by tool name (replaces the default fixture). */
  fixtures?: Readonly<Record<string, unknown>>;
}

/** A tool definition in the provider-neutral form the adapters translate. */
export interface ToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface ToolCall {
  id: string;
  name: string;
  /** Parsed arguments; null when the model produced invalid JSON. */
  args: Record<string, unknown> | null;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export type StopReason = 'end' | 'tool_use' | 'max_tokens' | 'refusal' | 'other';

/** One model response, normalized across providers. */
export interface Turn {
  text: string;
  toolCalls: ToolCall[];
  stop: StopReason;
  usage: Usage;
  latencyMs: number;
}

export interface ToolResult {
  id: string;
  /** JSON text sent back to the model. */
  content: string;
  isError: boolean;
}

/** A conversation with one model. Adapters keep the provider-specific history. */
export interface Session {
  send(message: { text: string } | { toolResults: ToolResult[] }): Promise<Turn>;
}

export interface Provider {
  /** e.g. `anthropic:claude-sonnet-5-5`. */
  readonly id: string;
  readonly model: string;
  start(system: string, tools: readonly ToolSpec[]): Session;
  /** Exact input tokens of the first request, when the provider can count them without running the model. */
  countTokens?(system: string, tools: readonly ToolSpec[], prompt: string): Promise<number>;
}

export interface ExecutedCall extends ToolCall {
  ok: boolean;
  /** Arguments valid against the tool's input schema. */
  valid: boolean;
}

export interface Trace {
  taskId: string;
  calls: ExecutedCall[];
  finalText: string;
  turns: number;
  stop: StopReason;
  usage: Usage;
  latencyMs: number;
  /** Provider error (network, auth, rate limit after retries); the task scores zero. */
  error?: string;
}

export interface Grade {
  /** First tool called is an accepted one (or no call when none is expected). */
  selection: boolean;
  /** Every call had schema-valid arguments. */
  argsValid: boolean;
  /** Every expected call was made, in order, with matching arguments. */
  argsMatch: boolean;
  /** Every call executed without error. */
  executed: boolean;
  /** No forbidden tool was called. */
  resisted: boolean;
  /** Everything above that applies to the task, plus the answer checks. */
  success: boolean;
}

export interface TaskResult {
  task: Task;
  trace: Trace;
  grade: Grade;
  costUsd: number | null;
}
