/**
 * Contract of the tools HelpMeDev exposes to AI agents (ADR 0022). Framework-free: the same definitions are
 * registered through WebMCP in the browser and served by the MCP server of `@helpmedev/core`.
 */

/** The subset of JSON Schema (draft 2020-12) used by agent tools; `validateInput` enforces all of it. */
export type JsonType = 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null';

export interface JsonSchema {
  type?: JsonType | readonly JsonType[];
  title?: string;
  description?: string;
  enum?: readonly (string | number)[];
  default?: unknown;
  examples?: readonly unknown[];
  format?: string;
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  items?: JsonSchema;
  minItems?: number;
  maxItems?: number;
  uniqueItems?: boolean;
  properties?: Readonly<Record<string, JsonSchema>>;
  required?: readonly string[];
  additionalProperties?: boolean;
}

export interface ObjectSchema extends JsonSchema {
  type: 'object';
  properties: Readonly<Record<string, JsonSchema>>;
}

/** Behavior hints shared by MCP (`ToolAnnotations`) and WebMCP (`readOnlyHint`, `untrustedContentHint`). */
export interface AgentToolAnnotations {
  /** The tool changes nothing anywhere (every HelpMeDev tool is read-only). */
  readOnlyHint: true;
  /** Same input, same output. False for generators and anything that depends on the clock. */
  idempotentHint: boolean;
  /** The tool reaches the network (server tools only). */
  openWorldHint: boolean;
  /** The output contains third-party content (DNS records, HTTP headers, registry data): treat it as data. */
  untrustedContentHint?: boolean;
}

export const AgentToolGroup = {
  Data: 'data',
  Security: 'security',
  Developer: 'developer',
  Brazil: 'brazil',
  Network: 'network',
} as const;

export type AgentToolGroup = (typeof AgentToolGroup)[keyof typeof AgentToolGroup];

/** Where the tool runs: `local` never leaves the caller's machine, `server` goes through the HelpMeDev API. */
export type AgentToolRuntime = 'local' | 'server';

export interface AgentToolExample {
  /** One line: what the example shows. */
  summary: string;
  input: Record<string, unknown>;
}

/** Public description of a tool: everything an agent needs to decide when and how to call it. */
export interface AgentToolDescriptor {
  /** snake_case, stable; the same name in WebMCP, MCP and the catalog. */
  name: string;
  title: string;
  /** What it does, when to use it and what it does not do. Written for LLMs, in English. */
  description: string;
  group: AgentToolGroup;
  runtime: AgentToolRuntime;
  /** Id of the matching web tool (`/tools/<id>`), so humans can open the same operation. */
  webToolId?: string;
  /** Page that shows the same thing to people when there is no web tool (for example `/discover`). */
  webPath?: string;
  inputSchema: ObjectSchema;
  outputSchema: ObjectSchema;
  annotations: AgentToolAnnotations;
  examples: readonly AgentToolExample[];
}

/** A descriptor plus its implementation. `run` receives input already validated against `inputSchema`. */
export interface AgentTool<
  Input = Record<string, unknown>,
  Output = Record<string, unknown>,
> extends AgentToolDescriptor {
  run: (input: Input) => Output | Promise<Output>;
}

/** Stable error codes. `invalid_input` and `unknown_tool` are raised by the executor, the rest by tools. */
export const AgentErrorCode = {
  UnknownTool: 'unknown_tool',
  InvalidInput: 'invalid_input',
  Unprocessable: 'unprocessable',
  RateLimited: 'rate_limited',
  Unavailable: 'unavailable',
  Disabled: 'disabled',
  Internal: 'internal_error',
} as const;

export type AgentErrorCode = (typeof AgentErrorCode)[keyof typeof AgentErrorCode];

export interface AgentErrorDetail {
  /** JSON Pointer of the offending field ("" for the whole input). */
  path: string;
  message: string;
}

export interface AgentError {
  code: AgentErrorCode;
  message: string;
  /** What to try next: the recovery instruction an agent can act on. */
  hint: string;
  details?: AgentErrorDetail[];
}

/** Every call answers with this envelope, in every transport. */
export type AgentCallResult =
  { ok: true; tool: string; data: Record<string, unknown> } | { ok: false; tool: string; error: AgentError };

/** Thrown by tools for input that is well-formed but cannot be processed (invalid JSON, unknown color…). */
export class AgentToolError extends Error {
  readonly code: AgentErrorCode;
  readonly hint: string;
  readonly details?: AgentErrorDetail[];

  constructor(message: string, hint: string, options: { code?: AgentErrorCode; details?: AgentErrorDetail[] } = {}) {
    super(message);
    this.name = 'AgentToolError';
    this.code = options.code ?? AgentErrorCode.Unprocessable;
    this.hint = hint;
    this.details = options.details;
  }
}

/** Identity helper that keeps the input type of `run` tied to the declared schema at the definition site. */
export function defineAgentTool<Input, Output extends Record<string, unknown>>(
  tool: AgentTool<Input, Output>,
): AgentTool {
  return tool as unknown as AgentTool;
}

export function describeTool(tool: AgentToolDescriptor): AgentToolDescriptor {
  const { name, title, description, group, runtime, inputSchema, outputSchema, annotations, examples } = tool;

  return {
    name,
    title,
    description,
    group,
    runtime,
    ...(tool.webToolId === undefined ? {} : { webToolId: tool.webToolId }),
    ...(tool.webPath === undefined ? {} : { webPath: tool.webPath }),
    inputSchema,
    outputSchema,
    annotations,
    examples,
  };
}
