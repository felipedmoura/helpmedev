import type { ReactNode } from 'react';

import { Heading, Spinner, Text } from '_ui';

export function LoadingState({ label }: { label: string }) {
  return (
    <div className="text-ink-muted flex items-center justify-center gap-3 py-16 font-mono text-sm">
      <Spinner label={label} />
      <span aria-hidden>{label}</span>
    </div>
  );
}

/** Centered message block for empty, error and not-found states. */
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
    <div className="border-line flex flex-col items-start gap-3 border-y border-dashed py-12">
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
