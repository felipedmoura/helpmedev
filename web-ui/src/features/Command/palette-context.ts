import { createContext, use } from 'react';

export interface PaletteContextValue {
  open: () => void;
}

export const PaletteContext = createContext<PaletteContextValue | null>(null);

export function usePalette(): PaletteContextValue {
  const context = use(PaletteContext);

  if (!context) {
    throw new Error('usePalette must be used inside <CommandPaletteProvider>.');
  }

  return context;
}

/** "⌘K" on Apple platforms, "Ctrl K" elsewhere. */
export function shortcutLabel(): string {
  return /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';
}
