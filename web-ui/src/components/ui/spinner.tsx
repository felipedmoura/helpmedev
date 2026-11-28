import { cx } from '_utils/cx';

export function Spinner({ label, className }: { label: string; className?: string }) {
  return (
    <span role="status" className={cx('inline-flex items-center gap-2', className)}>
      <span aria-hidden className="border-line border-t-accent size-4 animate-spin rounded-full border-2" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
