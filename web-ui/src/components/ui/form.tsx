import { useId, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useFlashOnChange } from '_hooks/ui/useFlashOnChange';
import { useFileErrorMessage } from '_hooks/ui/useFileErrorMessage';
import { FilePicker } from '_ui/file-picker';
import { cx } from '_utils/cx';
import { MAX_TEXT_FILE_BYTES, readTextFile } from '_utils/file';

/**
 * Shared look of text-like controls: a warm "editor" surface, an accent caret and a soft glow on focus.
 * Read-only controls (outputs) switch to a sunken surface with an accent bar, so results look different from inputs.
 */
export const controlStyles =
  'bg-paper-raised text-ink border-line-strong caret-accent placeholder:text-ink-subtle hover:border-ink-subtle w-full rounded-sm border font-mono text-sm transition-[border-color,box-shadow,background-color] duration-200 focus-visible:border-accent focus-visible:ring-accent/25 focus-visible:ring-4 focus-visible:outline-none aria-invalid:border-danger aria-invalid:ring-danger/20 aria-invalid:ring-4 read-only:bg-paper-sunken read-only:border-l-accent read-only:border-l-2 read-only:cursor-default';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cx(controlStyles, 'h-10 px-3', className)} {...props} />;
}

/**
 * `className` replaces the default min-height: equal-specificity Tailwind utilities cannot override each other.
 * Read-only textareas (outputs) grow with their content instead of showing a scrollbar; the min-height is kept.
 */
export function TextArea({
  className = 'min-h-64',
  ref,
  onFileText,
  ...props
}: ComponentProps<'textarea'> & {
  /** Enables loading a text file by drop or file dialog; receives the file's content (replaces the value). */
  onFileText?: (text: string) => void;
}) {
  const flash = useFlashOnChange(props.readOnly ? String(props.value ?? '') : '');
  const element = useRef<HTMLTextAreaElement | null>(null);
  const grow = props.readOnly === true;
  const { t } = useTranslation();
  const message = useFileErrorMessage();
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string>();

  useLayoutEffect(() => {
    const textarea = element.current;

    if (grow && textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${String(textarea.scrollHeight)}px`;
    }
  }, [grow, props.value]);

  const load = async (file: File) => {
    const result = await readTextFile(file);

    if (result.ok) {
      setError(undefined);
      onFileText?.(result.value);
    } else {
      setError(message(result.reason, MAX_TEXT_FILE_BYTES));
    }
  };

  const hasFiles = (event: React.DragEvent) => event.dataTransfer.types.includes('Files');

  return (
    <>
      <textarea
        ref={(node) => {
          element.current = node;

          if (typeof ref === 'function') {
            ref(node);
          } else if (ref) {
            ref.current = node;
          }
        }}
        spellCheck={false}
        className={cx(
          controlStyles,
          'resize-y p-3 leading-relaxed',
          grow && 'overflow-y-hidden',
          dragging && 'border-accent ring-accent/25 ring-4',
          flash,
          className,
        )}
        {...props}
        {...(onFileText && {
          onDragOver: (event: React.DragEvent<HTMLTextAreaElement>) => {
            if (hasFiles(event)) {
              event.preventDefault();
              setDragging(true);
            }
          },
          onDragLeave: () => {
            setDragging(false);
          },
          onDrop: (event: React.DragEvent<HTMLTextAreaElement>) => {
            setDragging(false);
            const file = event.dataTransfer.files[0];

            if (file) {
              event.preventDefault();
              void load(file);
            }
          },
        })}
      />
      {onFileText && (
        <div className="-mt-1 flex flex-wrap items-center gap-x-2 text-xs">
          <FilePicker
            onFile={(file) => void load(file)}
            hint={<span className="text-ink-subtle">{t('file.dropHint')}</span>}
          />
          {error && (
            <span role="alert" className="text-danger font-medium">
              {error}
            </span>
          )}
        </div>
      )}
    </>
  );
}

/** Native checkbox drawn as a rounded box; the check is stroked in when selected. */
export function Checkbox({ label, className, ...props }: Omit<ComponentProps<'input'>, 'type'> & { label: ReactNode }) {
  return (
    <label
      data-checkbox
      className={cx(
        'text-ink-muted bg-paper-raised border-line-strong hover:border-ink-subtle hover:text-ink has-[:checked]:text-ink has-[:checked]:border-accent/60 has-[:checked]:bg-accent-soft/40 inline-flex h-10 cursor-pointer items-center gap-2.5 rounded-sm border px-3 font-mono text-sm transition-[color,background-color,border-color] select-none',
        className,
      )}
    >
      <span className="has-[:checked]:animate-pop relative inline-grid size-[18px] shrink-0 place-items-center has-[:checked]:[&_path]:[stroke-dashoffset:0]">
        <input
          type="checkbox"
          className="border-line-strong bg-paper-raised checked:border-accent checked:bg-accent hover:border-ink-subtle focus-visible:ring-accent/25 size-[18px] cursor-pointer appearance-none rounded-[5px] border transition-[background-color,border-color,transform] duration-150 focus-visible:ring-4 focus-visible:outline-none active:scale-90 disabled:cursor-not-allowed disabled:opacity-50"
          {...props}
        />
        <svg viewBox="0 0 16 16" aria-hidden className="text-on-accent pointer-events-none absolute size-3">
          <path
            d="M3.5 8.5l3 3 6-7"
            pathLength="1"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-[stroke-dashoffset] duration-200 ease-out [stroke-dasharray:1] [stroke-dashoffset:1]"
          />
        </svg>
      </span>
      {label}
    </label>
  );
}

/** Computed result shown inline (digests, converted values). Flashes when the value changes. */
export function Output({ className, children, ...props }: ComponentProps<'output'>) {
  const flash = useFlashOnChange(typeof children === 'string' ? children : '');

  return (
    <output
      className={cx(
        'bg-paper-sunken border-l-accent rounded-sm border border-l-2 border-transparent px-2.5 py-1.5 font-mono text-sm break-all',
        flash,
        className,
      )}
      {...props}
    >
      {children}
    </output>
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
    <div data-field className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-ink-muted font-mono text-xs font-medium">
        {label}
      </label>
      {children({ id, 'aria-describedby': describedBy, ...(error ? { 'aria-invalid': true } : {}) })}
      {hint && !error && (
        <p id={hintId} data-field-hint className="text-ink-muted text-xs">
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
      <legend className="text-ink-muted mb-1.5 font-mono text-xs font-medium">{legend}</legend>
      {children}
    </fieldset>
  );
}
