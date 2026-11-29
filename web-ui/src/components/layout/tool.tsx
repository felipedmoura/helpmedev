import type { ReactNode } from 'react';

import { cx } from '_utils/cx';

/**
 * Row of tool controls (options + actions). Fields and checkboxes share one grid of equal-height cells
 * and stretch to fill the row (as wide as the panes below); buttons keep their natural size.
 */
export function ToolToolbar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        'flex flex-wrap items-end gap-3 has-[[data-field-hint]]:pb-6 [&>[data-checkbox]]:min-w-44 [&>[data-checkbox]]:flex-[1_1_11rem] [&>[data-field]]:relative [&>[data-field]]:min-w-40 [&>[data-field]]:flex-[1_1_11rem] [&>[data-field]>[data-field-hint]]:absolute [&>[data-field]>[data-field-hint]]:inset-x-0 [&>[data-field]>[data-field-hint]]:top-full [&>[data-field]>[data-field-hint]]:mt-1.5',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Input / output panes, side by side on wide screens. */
export function ToolPanes({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 lg:grid-cols-2">{children}</div>;
}

/** The editor-like surface of a tool: a quiet header strip with title and actions above the content. */
export function ToolPane({ title, actions, children }: { title: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-h-8 items-center justify-between gap-2">
        <span className="text-ink-muted font-mono text-xs font-medium">{title}</span>
        {actions && <div className="flex items-center gap-1.5">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
