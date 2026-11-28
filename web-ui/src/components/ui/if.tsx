import type { ReactNode } from 'react';

export function When({ condition, children }: { condition: unknown; children: ReactNode }) {
  return condition ? children : null;
}

export function Unless({ condition, children }: { condition: unknown; children: ReactNode }) {
  return condition ? null : children;
}
