import { useId, type ComponentProps, type ReactNode } from 'react';

import { cx } from '_utils/cx';

const control =
  'bg-paper text-ink border-line-strong placeholder:text-ink-muted/70 w-full rounded-sm border-[1.5px] font-mono text-sm transition-colors focus-visible:outline-none focus-visible:border-accent aria-invalid:border-danger';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cx(control, 'h-10 px-3', className)} {...props} />;
}

/** `className` replaces the default min-height: equal-specificity Tailwind utilities cannot override each other. */
export function TextArea({ className = 'min-h-64', ...props }: ComponentProps<'textarea'>) {
  return <textarea spellCheck={false} className={cx(control, 'resize-y p-3 leading-relaxed', className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cx(control, 'h-10 cursor-pointer px-2', className)} {...props} />;
}

export function Checkbox({ label, className, ...props }: Omit<ComponentProps<'input'>, 'type'> & { label: ReactNode }) {
  return (
    <label className={cx('inline-flex cursor-pointer items-center gap-2 font-mono text-sm select-none', className)}>
      <input type="checkbox" className="accent-accent size-4 cursor-pointer" {...props} />
      {label}
    </label>
  );
}

/**
 * Labelled form control with optional hint and error. The render prop receives
 * the ids to wire up `id` / `aria-describedby` / `aria-invalid`.
 */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true }) => ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-ink-muted font-mono text-xs font-medium tracking-wider uppercase">
        {label}
      </label>
      {children({ id, 'aria-describedby': describedBy, ...(error ? { 'aria-invalid': true } : {}) })}
      {hint && !error && (
        <p id={hintId} className="text-ink-muted text-xs">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-danger text-xs font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

/** Group of related controls (checkbox sets, radio-like buttons). */
export function Fieldset({
  legend,
  children,
  className,
}: {
  legend: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <fieldset className={cx('flex flex-col gap-2', className)}>
      <legend className="text-ink-muted mb-1.5 font-mono text-xs font-medium tracking-wider uppercase">{legend}</legend>
      {children}
    </fieldset>
  );
}
