import type { ComponentProps } from 'react';

import { cx } from '_utils/cx';

const tones = {
  neutral: 'text-ink bg-paper-sunken',
  accent: 'text-accent-ink bg-accent-soft',
  ok: 'text-ok bg-ok-soft',
  muted: 'text-ink-muted bg-paper-sunken',
  warn: 'text-warn bg-warn-soft',
  danger: 'text-danger bg-danger-soft',
} as const;

export type BadgeTone = keyof typeof tones;

export function Badge({ tone = 'neutral', className, ...props }: ComponentProps<'span'> & { tone?: BadgeTone }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono text-[11px] leading-4 font-medium',
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
