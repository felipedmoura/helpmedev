import { type ReactNode, type SyntheticEvent } from 'react';
import { Search } from 'lucide-react';

import { ToolToolbar } from '_layout/tool';
import { Button, Field, Input, Spinner } from '_ui';

/** Shared input + submit row of the CEP and CNPJ lookups. */
export function LookupForm({
  label,
  value,
  placeholder,
  error,
  pending,
  lookupLabel,
  pendingLabel,
  onChange,
  onSubmit,
}: {
  label: string;
  value: string;
  placeholder: string;
  error?: string;
  pending: boolean;
  lookupLabel: ReactNode;
  pendingLabel: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={submit} noValidate>
      <ToolToolbar className="items-start">
        <div className="min-w-64 flex-1">
          <Field label={label} error={error}>
            {(props) => (
              <Input
                {...props}
                value={value}
                placeholder={placeholder}
                autoComplete="off"
                inputMode="text"
                className="font-mono"
                onChange={(event) => {
                  onChange(event.target.value);
                }}
              />
            )}
          </Field>
        </div>
        <Button type="submit" variant="primary" disabled={pending || !value.trim()} className="mt-[22px]">
          {pending ? <Spinner label={pendingLabel} /> : <Search aria-hidden className="size-4" />}
          {pending ? pendingLabel : lookupLabel}
        </Button>
      </ToolToolbar>
    </form>
  );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="contents">
      <dt className="text-ink-muted font-mono text-xs sm:pt-0.5">{label}</dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}
