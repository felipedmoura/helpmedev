import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';

import { useAgentSettings } from '_state/useAgentSettings';

import { recordAgentActivity } from './activity';
import { getModelContext } from './modelContext';
import { registerWebMcpTools } from './register';
import { setWebMcpStatus } from './status';

/**
 * Exposes HelpMeDev's tools to in-browser agents through WebMCP (ADR 0022). Renders nothing. The tool catalog is
 * loaded lazily and only when the browser supports WebMCP and the person has not turned agents off, so other
 * visitors pay nothing for it.
 */
export function WebMcpBridge() {
  const navigate = useNavigate();
  // Tools are registered once per permission change; navigation must not unregister and re-register all of them.
  const navigateRef = useRef(navigate);
  const { settings } = useAgentSettings();
  const { enabled, serverTools } = settings;

  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  useEffect(() => {
    const context = getModelContext();

    setWebMcpStatus({ supported: context !== undefined, registered: [], failed: [] });

    if (!context || !enabled) {
      return;
    }

    const controller = new AbortController();

    void import('./bindings').then(({ buildBindings }) => {
      if (controller.signal.aborted) {
        return;
      }

      const bindings = buildBindings({ serverTools, navigate: (path) => void navigateRef.current(path) });
      const failed: string[] = [];

      registerWebMcpTools(context, bindings, {
        signal: controller.signal,
        onActivity: recordAgentActivity,
        onError: (tool) => {
          failed.push(tool);
          setWebMcpStatus({ failed: [...failed] });
        },
      });
      setWebMcpStatus({
        registered: bindings.map((binding) => binding.descriptor.name).filter((name) => !failed.includes(name)),
      });
    });

    return () => {
      controller.abort();
      setWebMcpStatus({ registered: [], failed: [] });
    };
  }, [enabled, serverTools]);

  return null;
}
