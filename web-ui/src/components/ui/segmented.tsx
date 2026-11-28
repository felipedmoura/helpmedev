import { useRef, type KeyboardEvent } from 'react';

import { cx } from '_utils/cx';

/** Single-choice toggle (radio group) for a handful of options. Arrow keys move the selection. */
export function SegmentedControl<Value extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
  label: string;
}) {
  const group = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;

    if (step === 0) {
      return;
    }

    event.preventDefault();
    const index = options.findIndex((option) => option.value === value);
    const next = options[(index + step + options.length) % options.length];

    if (next) {
      onChange(next.value);
      group.current?.querySelectorAll<HTMLElement>('[role="radio"]')[options.indexOf(next)]?.focus();
    }
  };

  const index = Math.max(
    options.findIndex((option) => option.value === value),
    0,
  );

  return (
    <div
      ref={group}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      style={{ gridTemplateColumns: `repeat(${String(options.length)}, minmax(0, 1fr))` }}
      className="bg-paper-sunken relative inline-grid rounded-sm p-0.5"
    >
      {/* The thumb slides between equal-width cells: pure CSS, no measuring. */}
      <span
        aria-hidden
        style={{
          width: `calc((100% - 4px) / ${String(options.length)})`,
          transform: `translateX(${String(index * 100)}%)`,
        }}
        className="bg-paper-raised absolute top-0.5 bottom-0.5 left-0.5 rounded-[4px] shadow-sm transition-transform duration-300 ease-(--ease-snap)"
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          tabIndex={value === option.value ? 0 : -1}
          onClick={() => {
            onChange(option.value);
          }}
          className={cx(
            'relative h-8 cursor-pointer rounded-[4px] px-3 font-mono text-sm font-medium transition-colors duration-200',
            value === option.value ? 'text-ink' : 'text-ink-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
