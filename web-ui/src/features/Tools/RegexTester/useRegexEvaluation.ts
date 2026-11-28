import { useEffect, useMemo, useState } from 'react';

import { evaluateRegex, type RegexRequest, type RegexResult } from './regex';

/** A pattern that has not answered within this time is treated as catastrophic backtracking. */
export const REGEX_TIMEOUT_MS = 1000;

const DEBOUNCE_MS = 150;

const workersAvailable = typeof Worker !== 'undefined';

/**
 * Evaluates the request in a dedicated Web Worker that is terminated on
 * timeout or when the inputs change. Falls back to synchronous evaluation
 * where workers do not exist (tests, very old browsers). While a new result
 * is computed, the previous one stays visible.
 */
export function useRegexEvaluation(request: RegexRequest | null): RegexResult | null {
  const [workerResult, setWorkerResult] = useState<RegexResult | null>(null);
  const { pattern, flags, text, replacement } = request ?? { pattern: '', flags: '', text: '', replacement: null };
  const enabled = request !== null;

  const inlineResult = useMemo(
    () => (enabled && !workersAvailable ? evaluateRegex({ pattern, flags, text, replacement }) : null),
    [enabled, pattern, flags, text, replacement],
  );

  useEffect(() => {
    if (!enabled || !workersAvailable) {
      return;
    }

    let worker: Worker | null = null;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const debounce = setTimeout(() => {
      worker = new Worker(new URL('./regex.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (event: MessageEvent<RegexResult>) => {
        clearTimeout(timeout);
        setWorkerResult(event.data);
        worker?.terminate();
      };
      timeout = setTimeout(() => {
        worker?.terminate();
        setWorkerResult({ ok: false, error: 'timeout' });
      }, REGEX_TIMEOUT_MS);
      worker.postMessage({ pattern, flags, text, replacement } satisfies RegexRequest);
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(debounce);
      clearTimeout(timeout);
      worker?.terminate();
    };
  }, [enabled, pattern, flags, text, replacement]);

  if (!enabled) {
    return null;
  }

  return workersAvailable ? workerResult : inlineResult;
}
