import type { ComponentProps } from 'react';

import { cx } from '_utils/cx';

const variants = {
  primary:
    'bg-accent text-on-accent border-line-strong shadow-tag hover:-translate-x-px hover:-translate-y-px hover:shadow-tag-hover active:translate-x-0.5 active:translate-y-0.5 active:shadow-none',
  secondary: 'bg-paper-raised text-ink border-line-strong hover:bg-paper-sunken',
  ghost: 'border-transparent text-ink-muted hover:text-ink hover:bg-paper-sunken',
} as const;

const sizes = {
  sm: 'h-8 px-2.5 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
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
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-sm border-[1.5px] font-mono font-medium tracking-tight whitespace-nowrap transition-[transform,box-shadow,background-color,color] duration-150 disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
