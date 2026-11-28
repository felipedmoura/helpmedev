import { cx } from '_utils/cx';

/** Single-choice toggle (radio group) for a handful of options. */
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
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="border-line-strong inline-flex rounded-sm border-[1.5px] p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => {
            onChange(option.value);
          }}
          className={cx(
            'h-8 cursor-pointer rounded-[1px] px-3 font-mono text-sm font-medium transition-colors',
            value === option.value ? 'bg-ink text-paper' : 'text-ink-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
