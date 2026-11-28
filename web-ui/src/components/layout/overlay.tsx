import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { cx } from '_utils/cx';

const focusable =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

const placements = {
  top: 'items-start justify-center px-4 pt-[12vh]',
  left: 'items-stretch justify-start',
} as const;

/**
 * Modal layer for the command palette and the mobile drawer: backdrop, Esc to
 * close, Tab trapped inside, scroll locked, focus restored to the opener.
 */
export function Overlay({
  label,
  onClose,
  placement,
  children,
}: {
  label: string;
  onClose: () => void;
  placement: keyof typeof placements;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (!panel.current?.contains(document.activeElement)) {
      panel.current?.querySelector<HTMLElement>(focusable)?.focus();
    }

    return () => {
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, []);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();

      return;
    }

    if (event.key !== 'Tab') {
      return;
    }

    const items = [...(panel.current?.querySelectorAll<HTMLElement>(focusable) ?? [])];
    const first = items[0];
    const last = items[items.length - 1];

    if (!first || !last) {
      event.preventDefault();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div className={cx('fixed inset-0 z-50 flex', placements[placement])} onKeyDown={onKeyDown}>
      <div aria-hidden className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={label} className="relative flex max-w-full">
        {children}
      </div>
    </div>,
    document.body,
  );
}
