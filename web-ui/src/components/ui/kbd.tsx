import type { ComponentProps } from 'react';

import { cx } from '_utils/cx';

/** Keyboard shortcut hint. */
export function Kbd({ className, ...props }: ComponentProps<'kbd'>) {
  return (
    <kbd
      className={cx(
        'bg-paper-sunken text-ink-muted inline-flex min-w-5 items-center justify-center rounded-sm px-1.5 py-0.5 font-mono text-[11px] leading-4',
        className,
      )}
      {...props}
    />
  );
}
