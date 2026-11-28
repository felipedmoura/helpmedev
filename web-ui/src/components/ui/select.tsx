import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, type LucideIcon } from 'lucide-react';

import { controlStyles } from '_ui/form';
import { cx } from '_utils/cx';

export interface SelectOption<Value extends string> {
  value: Value;
  label: string;
  /** Language of the label, for options that are written in their own language. */
  lang?: string;
}

interface SelectProps<Value extends string> {
  value: Value;
  options: readonly SelectOption<Value>[];
  onValueChange: (value: Value) => void;
  id?: string;
  disabled?: boolean;
  className?: string;
  title?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  /** Where the list opens; use `top` near the bottom edge of the screen. */
  placement?: 'bottom' | 'top';
  /** `field` looks like an input; `ghost` is a borderless toolbar button. */
  variant?: 'field' | 'ghost';
  icon?: LucideIcon;
  /** Show only the icon (the value stays available to screen readers). */
  hideValue?: boolean;
}

/**
 * Custom dropdown following the ARIA "select-only combobox" pattern: the trigger keeps focus and points at the
 * active option, so keyboard and screen readers behave like a native select while the list matches the site.
 * Arrow keys, Home/End and typing move the highlight; Enter/Space choose; Escape and blur close.
 */
export function Select<Value extends string>({
  value,
  options,
  onValueChange,
  className,
  placement = 'bottom',
  variant = 'field',
  icon: Icon,
  hideValue = false,
  disabled,
  ...aria
}: SelectProps<Value>) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const typed = useRef({ text: '', timer: 0 });
  const selectedIndex = Math.max(
    options.findIndex((option) => option.value === value),
    0,
  );
  const selected = options[selectedIndex];
  const optionId = (index: number) => `${listId}-${String(index)}`;
  const last = options.length - 1;

  useEffect(() => {
    const pending = typed.current;

    return () => {
      window.clearTimeout(pending.timer);
    };
  }, []);

  useEffect(() => {
    // Scroll only the list: scrollIntoView would also scroll the page behind it.
    const list = open ? document.getElementById(listId) : null;
    const option = document.getElementById(`${listId}-${String(active)}`);

    if (list && option) {
      if (option.offsetTop < list.scrollTop) {
        list.scrollTop = option.offsetTop;
      } else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) {
        list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
      }
    }
  }, [open, active, listId]);

  const openList = () => {
    setActive(selectedIndex);
    setOpen(true);
  };

  const commit = (index: number) => {
    const option = options[index];

    if (option) {
      onValueChange(option.value);
    }

    setOpen(false);
  };

  const typeahead = (key: string) => {
    window.clearTimeout(typed.current.timer);
    typed.current.text += key.toLowerCase();
    typed.current.timer = window.setTimeout(() => {
      typed.current.text = '';
    }, 600);

    const text = typed.current.text;
    const from = open ? active : selectedIndex;
    const ordered = [...options.keys()].map((i) => (i + from + (text.length === 1 ? 1 : 0)) % options.length);
    const match = ordered.find((i) => options[i]?.label.toLowerCase().startsWith(text));

    if (match !== undefined) {
      if (open) {
        setActive(match);
      } else {
        commit(match);
      }
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (disabled) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!open) {
          openList();
        } else {
          setActive((index) => Math.min(Math.max(index + (event.key === 'ArrowDown' ? 1 : -1), 0), last));
        }
        break;
      }
      case 'Home':
      case 'End':
        if (open) {
          event.preventDefault();
          setActive(event.key === 'Home' ? 0 : last);
        }
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (open) {
          commit(active);
        } else {
          openList();
        }
        break;
      case 'Escape':
        if (open) {
          // Keeps a surrounding dialog (the mobile menu) open.
          event.stopPropagation();
          setOpen(false);
        }
        break;
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          typeahead(event.key);
        }
    }
  };

  const ghost = variant === 'ghost';

  return (
    <span className={cx('group relative', ghost ? 'inline-block' : 'block w-full')}>
      <button
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? optionId(active) : undefined}
        disabled={disabled}
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            openList();
          }
        }}
        onKeyDown={onKeyDown}
        // Space activates a button on key-up in some browsers; the key-down handler already handled it.
        onKeyUp={(event) => {
          if (event.key === ' ') {
            event.preventDefault();
          }
        }}
        onBlur={() => {
          setOpen(false);
        }}
        className={cx(
          ghost
            ? 'text-ink-muted hover:bg-paper-sunken hover:text-ink focus-visible:ring-accent/25 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-sm px-2 font-mono text-xs font-semibold transition-colors focus-visible:ring-4 focus-visible:outline-none disabled:opacity-50'
            : cx(
                controlStyles,
                'flex h-10 cursor-pointer items-center gap-2 px-3 text-left disabled:cursor-not-allowed disabled:opacity-50',
                open && 'border-accent ring-accent/25 ring-4',
              ),
          className,
        )}
        {...aria}
      >
        {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
        <span lang={selected?.lang} className={cx('min-w-0 flex-1 truncate', hideValue && 'sr-only')}>
          {selected?.label}
        </span>
        {!hideValue && (
          <ChevronDown
            aria-hidden
            className={cx(
              'text-ink-muted size-4 shrink-0 transition-transform duration-200',
              open && 'text-accent-ink rotate-180',
            )}
          />
        )}
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          onMouseDown={(event) => {
            // Keep focus on the trigger so a click never blurs (and closes) the list.
            event.preventDefault();
          }}
          className={cx(
            'bg-paper-raised animate-pop-in absolute z-30 max-h-64 w-max max-w-[min(20rem,90vw)] min-w-full overflow-auto rounded-md p-1 shadow-(--shadow-pop)',
            placement === 'top' ? 'bottom-full mb-1.5 origin-bottom' : 'top-full mt-1.5 origin-top',
            'left-0',
          )}
        >
          {options.map((option, index) => (
            <li
              key={option.value}
              id={optionId(index)}
              role="option"
              lang={option.lang}
              aria-selected={option.value === value}
              onMouseMove={() => {
                setActive(index);
              }}
              onClick={() => {
                commit(index);
              }}
              style={{ animationDelay: `${String(index * 22)}ms` }}
              className={cx(
                'animate-fade-in flex h-8 cursor-pointer items-center gap-3 rounded-sm px-2.5 font-mono text-sm whitespace-nowrap transition-colors duration-100',
                index === active ? 'bg-accent-soft text-accent-ink' : 'text-ink',
                option.value === value && 'font-semibold',
              )}
            >
              <span className="flex-1">{option.label}</span>
              {option.value === value && <Check aria-hidden className="animate-pop size-3.5 shrink-0" />}
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}
