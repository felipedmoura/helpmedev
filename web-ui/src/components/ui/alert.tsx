import type { ComponentProps } from 'react';
import { AlertTriangle, Info, OctagonAlert, type LucideIcon } from 'lucide-react';

import { cx } from '_utils/cx';

const tones: Record<'info' | 'warn' | 'danger', { box: string; icon: LucideIcon; iconClass: string }> = {
  info: { box: 'bg-paper-sunken text-ink-muted', icon: Info, iconClass: 'text-accent-ink' },
  warn: { box: 'bg-warn-soft text-ink', icon: AlertTriangle, iconClass: 'text-warn' },
  danger: { box: 'bg-danger-soft text-ink', icon: OctagonAlert, iconClass: 'text-danger' },
};

/** Inline notice. `danger` uses role="alert" so errors are announced. */
export function Alert({
  tone = 'info',
  className,
  children,
  ...props
}: Omit<ComponentProps<'div'>, 'role'> & { tone?: keyof typeof tones }) {
  const { box, icon: Icon, iconClass } = tones[tone];

  return (
    <div
      role={tone === 'danger' ? 'alert' : undefined}
      className={cx('animate-pop-in flex items-start gap-2.5 rounded-sm px-3 py-2.5 text-sm', box, className)}
      {...props}
    >
      <Icon aria-hidden className={cx('mt-0.5 size-4 shrink-0', iconClass)} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
