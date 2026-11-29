import { useEffect, useRef } from 'react';

interface Shortcut {
  key: string;
  /** Ctrl on Windows/Linux, ⌘ on macOS. */
  mod?: boolean;
  shift?: boolean;
}

/** Runs `handler` for a global keyboard shortcut while the component is mounted. */
export function useShortcut({ key, mod = true, shift = false }: Shortcut, handler: () => void): void {
  const latest = useRef(handler);

  useEffect(() => {
    latest.current = handler;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() === key.toLowerCase() &&
        (event.ctrlKey || event.metaKey) === mod &&
        event.shiftKey === shift &&
        !event.altKey
      ) {
        event.preventDefault();
        latest.current();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [key, mod, shift]);
}

/** Copies `value` with Ctrl/⌘+Shift+C, the usual "copy result" shortcut of the tools. */
export function useCopyShortcut(value: string): void {
  useShortcut({ key: 'c', shift: true }, () => {
    if (value) {
      void navigator.clipboard.writeText(value);
    }
  });
}
