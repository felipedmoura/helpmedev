import { useEffect, useState } from 'react';

/**
 * Result of an async computation for the *current* source. A result for a previous source is never returned,
 * so editing the input cannot show a stale verdict (same approach as the JWT verifier).
 * `compute` must be a stable function (module level).
 */
export function useDerived<Source extends object, Value>(
  source: Source | null,
  compute: (source: Source) => Promise<Value>,
): Value | null {
  const [state, setState] = useState<{ source: Source; value: Value } | null>(null);

  useEffect(() => {
    if (!source) {
      return;
    }

    let current = true;

    void compute(source).then((value) => {
      if (current) {
        setState({ source, value });
      }
    });

    return () => {
      current = false;
    };
  }, [source, compute]);

  return state && state.source === source ? state.value : null;
}
