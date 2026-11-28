import { useCallback, useEffect, useRef, useState } from 'react';

/** Copies text and exposes a short-lived "copied" flag for feedback. */
export function useClipboard(resetAfterMs = 1500) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  const copy = useCallback(
    async (text: string) => {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setCopied(false);
      }, resetAfterMs);
    },
    [resetAfterMs],
  );

  return { copied, copy };
}
