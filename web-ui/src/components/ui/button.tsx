import type { ComponentProps } from 'react';

import { cx } from '_utils/cx';

const variants = {
  primary:
    'bg-accent text-on-accent hover:shadow-[0_8px_20px_-8px_var(--accent)] hover:-translate-y-px hover:brightness-105 active:translate-y-0 active:brightness-95',
  secondary: 'bg-paper-sunken text-ink hover:bg-line',
  ghost: 'text-ink-muted hover:text-ink hover:bg-paper-sunken',
} as const;

const sizes = {
  sm: 'h-8 px-2.5 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  icon: 'size-9 text-sm',
} as const;

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
}

export function Button({ variant = 'secondary', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-sm font-mono font-medium whitespace-nowrap transition-[background-color,color,transform,box-shadow,filter] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
