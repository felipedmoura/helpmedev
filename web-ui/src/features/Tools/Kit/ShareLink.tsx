import { Check, Link2 } from 'lucide-react';
import { useLocation } from 'react-router';

import type { OptionDef, OptionValues } from '_features/Tools/Kit/option-values';
import { buildShareUrl, MAX_SHARE_INPUT_LENGTH } from '_features/Tools/Kit/share';
import { useToolTranslation } from '_features/Tools/tool-context';
import { localeFromPath, localePrefix } from '_i18n/locale-path';
import { useClipboard } from '_hooks/ui/useClipboard';
import { Button } from '_ui';

function localePrefixOfUrl(): string {
  const locale = localeFromPath(window.location.pathname);

  return locale ? localePrefix(locale) : '';
}

export interface ShareLinkProps {
  options: readonly OptionDef[];
  values: OptionValues;
  count?: number;
  /** When set, a second button copies a link that also carries the input. */
  input?: string;
}

/** Copies a link that restores the tool's options (and, on request, its input). The state stays in the URL fragment. */
export function ShareLink({ options, values, count, input }: ShareLinkProps) {
  const { t } = useToolTranslation();
  // The router path has no language prefix (it is the router base), so a shared link adds it back (/pt/...).
  const pathname = `${localePrefixOfUrl()}${useLocation().pathname}`;
  const plain = useClipboard();
  const withInput = useClipboard();
  const tooLong = (input?.length ?? 0) > MAX_SHARE_INPUT_LENGTH;

  return (
    <>
      <Button
        size="sm"
        aria-live="polite"
        onClick={() => void plain.copy(buildShareUrl(window.location.origin, pathname, { options, values, count }))}
      >
        {plain.copied ? (
          <Check aria-hidden className="animate-pop text-ok size-3.5" />
        ) : (
          <Link2 aria-hidden className="size-3.5" />
        )}
        {plain.copied ? t('linkCopied') : t('copyLink')}
      </Button>
      {input !== undefined && input !== '' && (
        <Button
          size="sm"
          aria-live="polite"
          disabled={tooLong}
          title={tooLong ? t('linkTooLong') : undefined}
          onClick={() =>
            void withInput.copy(buildShareUrl(window.location.origin, pathname, { options, values, count, input }))
          }
        >
          {withInput.copied ? (
            <Check aria-hidden className="animate-pop text-ok size-3.5" />
          ) : (
            <Link2 aria-hidden className="size-3.5" />
          )}
          {withInput.copied ? t('linkCopied') : t('copyLinkWithInput')}
        </Button>
      )}
    </>
  );
}
