import { use, useEffect, useRef, useState } from 'react';
import { History } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ToolContext } from '_features/Tools/tool-context';
import { useDebouncedValue } from '_hooks/ui/useDebouncedValue';
import { historyExcludedTools, previewOf } from '_state/history';
import { useHistory } from '_state/useHistory';
import { Button } from '_ui';

/** Time without typing before an input counts as deliberate and is recorded. */
const SETTLE_MS = 1500;

/**
 * "History" button for a tool's input pane (ADR 0019). Off until the user opts in; entries live only in this browser.
 * Renders nothing for tools whose input is a credential.
 */
export function HistoryMenu({
  value,
  onRestore,
  preview = previewOf,
}: {
  value: string;
  onRestore: (text: string) => void;
  /** How an entry is shown in the list; tools that pack several fields into one entry summarize them here. */
  preview?: (text: string) => string;
}) {
  const { t } = useTranslation();
  const toolId = use(ToolContext)?.id ?? '';
  const { enabled, entriesFor, setEnabled, record, clear } = useHistory();
  const [open, setOpen] = useState(false);
  // The tool's sample text must not become history: only record once the input has changed.
  const initial = useRef(value);
  const settled = useDebouncedValue(value, SETTLE_MS);
  const excluded = historyExcludedTools.has(toolId);

  useEffect(() => {
    if (enabled && !excluded && settled !== initial.current) {
      record(toolId, settled);
    }
  }, [settled, enabled, excluded, toolId, record]);

  if (excluded || !toolId) {
    return null;
  }

  const entries = entriesFor(toolId);

  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setOpen(false);
        }
      }}
    >
      <Button
        size="sm"
        variant="ghost"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => {
          setOpen((current) => !current);
        }}
      >
        <History aria-hidden className="size-3.5" />
        {t('history.title')}
      </Button>

      {open && (
        <div
          role="group"
          aria-label={t('history.title')}
          className="bg-paper-raised absolute top-full right-0 z-20 mt-1 flex w-72 max-w-[calc(100vw-2rem)] flex-col gap-2 rounded-md p-3 shadow-(--shadow-pop)"
        >
          {enabled ? (
            <>
              {entries.length === 0 ? (
                <p className="text-ink-muted text-xs">{t('history.empty')}</p>
              ) : (
                <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
                  {entries.map((entry) => (
                    <li key={`${String(entry.at)}-${entry.text}`}>
                      <button
                        type="button"
                        title={t('history.restore')}
                        onClick={() => {
                          onRestore(entry.text);
                          setOpen(false);
                        }}
                        className="hover:bg-paper-sunken w-full cursor-pointer rounded-sm px-2 py-1.5 text-left font-mono text-xs break-all"
                      >
                        {preview(entry.text)}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-ink-subtle text-[11px]">{t('history.warning')}</p>
              <div className="flex flex-wrap gap-2">
                {entries.length > 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      clear(toolId);
                    }}
                  >
                    {t('history.clear')}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEnabled(false);
                    setOpen(false);
                  }}
                >
                  {t('history.turnOff')}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm">{t('history.off')}</p>
              <p className="text-ink-subtle text-[11px]">{t('history.warning')}</p>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setEnabled(true);
                }}
              >
                {t('history.turnOn')}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
