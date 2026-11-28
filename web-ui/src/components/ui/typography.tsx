import type { ComponentProps } from 'react';

import { cx } from '_utils/cx';

/** Fixed scale: h1 display 32, h2 title 20, h3 subtitle 16. */
const headingSizes = {
  1: 'text-[1.75rem] leading-9 font-bold tracking-[-0.025em] sm:text-[2rem]',
  2: 'text-xl leading-7 font-semibold tracking-[-0.015em]',
  3: 'text-base leading-6 font-semibold tracking-tight',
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

/** Small monospace label for section titles in dense areas (sidebar, aside). */
export function Eyebrow({ className, ...props }: ComponentProps<'span'>) {
  return <span className={cx('text-ink-subtle font-mono text-[11px] font-medium', className)} {...props} />;
}

export function Code({ className, ...props }: ComponentProps<'code'>) {
  return <code className={cx('bg-paper-sunken rounded-sm px-1 py-0.5 font-mono text-[0.9em]', className)} {...props} />;
}
