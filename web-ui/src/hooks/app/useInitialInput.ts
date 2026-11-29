import { useState } from 'react';
import { useLocation } from 'react-router';

/** Text handed over through the URL fragment (`#_i=…`) by smart paste or "Send to", if any. */
export function useInitialInput(): string | undefined {
  const { hash } = useLocation();
  const [input] = useState(() => new URLSearchParams(hash.replace(/^#/, '')).get('_i') ?? undefined);

  return input;
}
