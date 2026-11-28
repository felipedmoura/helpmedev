import { Check, Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useClipboard } from '_hooks/ui/useClipboard';
import { Button, type ButtonProps } from '_ui/button';

export function CopyButton({ value, ...props }: Omit<ButtonProps, 'onClick' | 'children'> & { value: string }) {
  const { t } = useTranslation();
  const { copied, copy } = useClipboard();

  return (
    <Button size="sm" disabled={!value} onClick={() => void copy(value)} aria-live="polite" {...props}>
      {copied ? (
        <Check aria-hidden className="animate-pop text-ok size-3.5" />
      ) : (
        <Copy aria-hidden className="size-3.5" />
      )}
      {copied ? t('actions.copied') : t('actions.copy')}
    </Button>
  );
}
