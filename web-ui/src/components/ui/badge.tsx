import type { ComponentProps } from 'react';

import { cx } from '_utils/cx';

const tones = {
  neutral: 'text-ink border-line-strong',
  accent: 'text-accent-ink border-accent',
  ok: 'text-ok border-ok',
  muted: 'text-ink-muted border-line',
  warn: 'text-warn border-warn',
  danger: 'text-danger border-danger',
} as const;

export type BadgeTone = keyof typeof tones;

export function Badge({ tone = 'neutral', className, ...props }: ComponentProps<'span'> & { tone?: BadgeTone }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[10px] leading-none font-semibold tracking-[0.12em] uppercase',
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
