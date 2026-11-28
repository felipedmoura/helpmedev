import type { ReactNode } from 'react';

import { Heading, Spinner, Text } from '_ui';

/** Placeholder while a lazily loaded tool chunk arrives; hints at the two-pane layout. */
export function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-4 py-2" aria-busy="true">
      <Spinner label={label} className="text-ink-muted font-mono text-sm" />
      <div aria-hidden className="grid gap-4 lg:grid-cols-2">
        <div className="bg-paper-sunken h-64 animate-pulse rounded-md" />
        <div className="bg-paper-sunken h-64 animate-pulse rounded-md" />
      </div>
    </div>
  );
}

/** Message block for empty, error and not-found states. */
export function MessageState({
  code,
  title,
  body,
  action,
}: {
  code?: string;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="bg-paper-raised flex flex-col items-start gap-3 rounded-md p-6 sm:p-8">
      {code && <span className="text-accent-ink font-mono text-sm font-semibold">{code}</span>}
      <Heading level={2}>{title}</Heading>
      {body && (
        <Text muted className="max-w-prose">
          {body}
        </Text>
      )}
      {action}
    </div>
  );
}
