import type { ComponentProps } from 'react';

import { cx } from '_utils/cx';

const headingSizes = {
  1: 'text-4xl sm:text-6xl font-extrabold tracking-[-0.035em] leading-[0.95]',
  2: 'text-2xl sm:text-3xl font-bold tracking-[-0.02em]',
  3: 'text-lg font-semibold tracking-tight',
} as const;

export function Heading({ level, className, ...props }: ComponentProps<'h1'> & { level: 1 | 2 | 3 }) {
  const Tag = `h${level}` as const;

  return <Tag className={cx('text-ink text-balance', headingSizes[level], className)} {...props} />;
}

export function Text({ muted = false, className, ...props }: ComponentProps<'p'> & { muted?: boolean }) {
  return (
    <p className={cx('leading-relaxed text-pretty', muted ? 'text-ink-muted' : 'text-ink', className)} {...props} />
  );
}

/** Small uppercase monospace label ("eyebrow"). */
export function Eyebrow({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      className={cx('text-ink-muted font-mono text-[11px] font-medium tracking-[0.14em] uppercase', className)}
      {...props}
    />
  );
}

export function Code({ className, ...props }: ComponentProps<'code'>) {
  return <code className={cx('bg-paper-sunken rounded-sm px-1 py-0.5 font-mono text-[0.9em]', className)} {...props} />;
}
