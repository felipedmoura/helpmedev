import { AgentErrorCode, AgentToolError, type AgentCallResult, type AgentTool } from './contract';
import { validateInput } from './validate';

/** JSON-safe copy of a tool result: bigint becomes a string, Date an ISO string, undefined fields disappear. */
export function toJsonValue<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, item: unknown) => (typeof item === 'bigint' ? item.toString() : item)),
  ) as T;
}

/**
 * Single entry point for every agent call, whatever the transport: validates the input against the tool's
 * schema, runs the tool and turns any outcome into the `AgentCallResult` envelope. Never throws.
 */
export async function executeAgentTool(
  tools: readonly AgentTool[],
  name: string,
  input: unknown,
): Promise<AgentCallResult> {
  const tool = tools.find((candidate) => candidate.name === name);

  if (!tool) {
    return {
      ok: false,
      tool: name,
      error: {
        code: AgentErrorCode.UnknownTool,
        message: `There is no tool named "${name}".`,
        hint: `List the tools again and use one of: ${tools.map((candidate) => candidate.name).join(', ')}.`,
      },
    };
  }

  const validation = validateInput(tool.inputSchema, input);

  if (!validation.ok) {
    return {
      ok: false,
      tool: name,
      error: {
        code: AgentErrorCode.InvalidInput,
        message: 'The input does not match the tool input schema.',
        hint: 'Fix the fields listed in details (JSON Pointers into the input) and call the tool again.',
        details: validation.errors,
      },
    };
  }

  try {
    const data = toJsonValue(await tool.run(validation.value));

    return { ok: true, tool: name, data };
  } catch (error) {
    if (error instanceof AgentToolError) {
      return {
        ok: false,
        tool: name,
        error: {
          code: error.code,
          message: error.message,
          hint: error.hint,
          ...(error.details ? { details: error.details } : {}),
        },
      };
    }

    return {
      ok: false,
      tool: name,
      error: {
        code: AgentErrorCode.Internal,
        message: 'The tool failed unexpectedly.',
        hint: 'Retrying with the same input will fail again; simplify the input or use another tool.',
      },
    };
  }
}
