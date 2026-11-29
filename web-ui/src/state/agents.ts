/**
 * What in-browser AI agents may do on this site (ADR 0022). Pure functions; React wiring lives in `useAgentSettings.ts`.
 * Local tools are on by default (input never leaves the browser); server tools, which send input to the API, are off
 * until the person turns them on.
 */
export const agentSettingsStorageKey = 'helpmedev.agents.v1';

export interface AgentSettings {
  /** Expose tools through WebMCP at all. */
  enabled: boolean;
  /** Also expose tools that send their input to the HelpMeDev server (DNS, HTTP inspector, CNPJ…). */
  serverTools: boolean;
}

export const defaultAgentSettings: AgentSettings = { enabled: true, serverTools: false };

/** Stored data is untrusted: anything unexpected falls back to the defaults. */
export function parseAgentSettings(raw: string | null): AgentSettings {
  if (!raw) {
    return defaultAgentSettings;
  }

  try {
    const value: unknown = JSON.parse(raw);

    if (typeof value !== 'object' || value === null) {
      return defaultAgentSettings;
    }

    const { enabled, serverTools } = value as Partial<Record<keyof AgentSettings, unknown>>;

    return {
      enabled: typeof enabled === 'boolean' ? enabled : defaultAgentSettings.enabled,
      serverTools: typeof serverTools === 'boolean' ? serverTools : defaultAgentSettings.serverTools,
    };
  } catch {
    return defaultAgentSettings;
  }
}
