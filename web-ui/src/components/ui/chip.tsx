import type { ComponentProps } from 'react';

import { cx } from '_utils/cx';

/** Toggleable filter pill. `pressed` is exposed to assistive tech via aria-pressed. */
export function Chip({ pressed, className, ...props }: ComponentProps<'button'> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cx(
        'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 font-mono text-xs font-medium transition-[background-color,color,transform] duration-150 active:scale-95',
        pressed ? 'bg-accent-soft text-accent-ink' : 'bg-paper-sunken text-ink-muted hover:text-ink',
        className,
      )}
      {...props}
    />
  );
}
