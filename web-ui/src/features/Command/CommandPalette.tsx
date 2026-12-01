import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import {
  CornerDownLeft,
  GraduationCap,
  Languages,
  Pin,
  PinOff,
  Route,
  Search,
  SunMoon,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMatch, useNavigate } from 'react-router';

import { fallbackLocale, LocaleInfo, locales } from '_enums/Locale';
import { ResourceSection, ResourceSectionInfo, resourceSections } from '_enums/ExternalResource/ResourceSection';
import { Theme } from '_enums/Theme';
import { useToolSearch } from '_features/Catalog/useToolSearch';
import { PaletteContext, shortcutLabel } from '_features/Command/palette-context';
import { detectTools } from '_features/Tools/Detect/detect';
import { handoffPath, inputToolIds, MAX_HANDOFF_LENGTH } from '_features/Tools/Detect/input-tools';
import { findTool } from '_features/Tools/registry';
import { toolNamespace, type ToolManifest } from '_features/Tools/types';
import { toolPath } from '_hooks/app/links';
import { Overlay } from '_layout/overlay';
import { changeLocale } from '_i18n/change-locale';
import { usePreferences } from '_state/preferences-context';
import { useToolLists, useUsage } from '_state/usage-context';
import { Kbd } from '_ui';
import { cx } from '_utils/cx';
import { normalizeText } from '_utils/str';

interface Item {
  id: string;
  label: string;
  icon: LucideIcon;
  run: () => void;
}

interface Group {
  id: string;
  label: string;
  items: Item[];
}

const themeOrder = [Theme.System, Theme.Light, Theme.Dark] as const;

/** Owns the open state and the global shortcuts: Ctrl/⌘+K anywhere, "/" outside text fields. */
export function CommandPaletteProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const value = useMemo(
    () => ({
      open: () => {
        setOpen(true);
      },
    }),
    [],
  );

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const typing = (event.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable="true"]');

      if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        setOpen((current) => !current);
      } else if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        setOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <PaletteContext value={value}>
      {children}
      {open && (
        <CommandPalette
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </PaletteContext>
  );
}

function CommandPalette({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const currentToolId = useMatch('/tools/:toolId')?.params.toolId;
  const { theme, setTheme } = usePreferences();
  const { usage, togglePin, clearHistory } = useUsage();
  const lists = useToolLists({ recent: 5, frequent: 4 });
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  /** Full pasted text: the single-line input would drop its line breaks. */
  const [pasted, setPasted] = useState<string>();
  const results = useToolSearch(query);

  const source = (pasted ?? query).trim();
  const detected = useMemo(
    () =>
      source.length <= MAX_HANDOFF_LENGTH
        ? detectTools(source).filter((id) => inputToolIds.includes(id) && findTool(id))
        : [],
    [source],
  );

  const groups = useMemo(() => {
    const toolName = (tool: ToolManifest) => t('name', { ns: toolNamespace(tool.id) });
    const toolItem = (tool: ToolManifest): Item => ({
      id: `tool-${tool.id}`,
      label: toolName(tool),
      icon: tool.icon,
      run: () => void navigate(toolPath(tool.id)),
    });
    const seen = new Set<string>();
    const unseen = (tools: ToolManifest[]) => tools.filter((tool) => !seen.has(tool.id) && seen.add(tool.id));
    const result: Group[] = [];
    const term = normalizeText(query);

    const detectedItems = detected.flatMap((id): Item[] => {
      const tool = findTool(id);

      return tool
        ? [
            {
              id: `detected-${id}`,
              label: t('palette.openWith', { name: toolName(tool) }),
              icon: tool.icon,
              run: () => void navigate(handoffPath(toolPath(id), source)),
            },
          ]
        : [];
    });

    if (detectedItems.length > 0) {
      result.push({ id: 'detected', label: t('palette.groups.detected'), items: detectedItems });
    }

    if (term) {
      result.push({ id: 'tools', label: t('palette.groups.tools'), items: results.map(toolItem) });
    } else {
      result.push(
        { id: 'pinned', label: t('nav.pinned'), items: unseen(lists.pinned).map(toolItem) },
        { id: 'recent', label: t('nav.recent'), items: unseen(lists.recent).map(toolItem) },
        { id: 'frequent', label: t('palette.groups.frequent'), items: unseen(lists.frequent).map(toolItem) },
      );
      const rest = results.filter((tool) => !seen.has(tool.id));
      result.push({ id: 'tools', label: t('palette.groups.tools'), items: rest.map(toolItem) });
    }

    const go: Item[] = resourceSections.map((section) => ({
      id: `go-${section}`,
      label: t(`resources.sections.${section}.name`),
      icon: ResourceSectionInfo[section].icon,
      run: () => void navigate(ResourceSectionInfo[section].path),
    }));

    // Opening it is the person's explicit choice, so the search words reaching the server then is expected.
    if (query.trim().length >= 2) {
      go.unshift({
        id: 'search-discover',
        label: t('palette.actions.searchDiscover', { query: query.trim() }),
        icon: ResourceSectionInfo[ResourceSection.Discover].icon,
        run: () => void navigate(`/discover?q=${encodeURIComponent(query.trim())}`),
      });
    }

    go.push({ id: 'go-learn', label: t('learn.name'), icon: GraduationCap, run: () => void navigate('/learn') });
    go.push({ id: 'go-roadmap', label: t('roadmap.name'), icon: Route, run: () => void navigate('/roadmap') });

    const currentTool = findTool(currentToolId);
    const nextTheme = themeOrder[(themeOrder.indexOf(theme) + 1) % themeOrder.length] ?? Theme.System;
    const actions: Item[] = [
      {
        id: 'theme',
        label: t('palette.actions.theme', { theme: t(`theme.${nextTheme}`) }),
        icon: SunMoon,
        run: () => {
          setTheme(nextTheme);
        },
      },
      ...locales
        .filter((locale) => (locale as string) !== (i18n.resolvedLanguage ?? fallbackLocale))
        .map((locale) => ({
          id: `language-${locale}`,
          label: t('palette.actions.language', { language: LocaleInfo[locale].nativeName }),
          icon: Languages,
          run: () => void changeLocale(i18n, locale),
        })),
    ];

    if (currentTool) {
      const pinned = usage.pinned.includes(currentTool.id);
      actions.unshift({
        id: 'pin',
        label: t(pinned ? 'palette.actions.unpin' : 'palette.actions.pin', { name: toolName(currentTool) }),
        icon: pinned ? PinOff : Pin,
        run: () => {
          togglePin(currentTool.id);
        },
      });
    }

    if (lists.hasHistory) {
      actions.push({ id: 'clear', label: t('palette.actions.clearHistory'), icon: Trash2, run: clearHistory });
    }

    const matches = (item: Item) => !term || normalizeText(item.label).includes(term);

    result.push(
      { id: 'go', label: t('palette.groups.go'), items: go.filter(matches) },
      { id: 'actions', label: t('palette.groups.actions'), items: actions.filter(matches) },
    );

    return result.filter((group) => group.items.length > 0);
  }, [
    t,
    i18n,
    query,
    detected,
    source,
    results,
    lists,
    navigate,
    currentToolId,
    theme,
    setTheme,
    usage.pinned,
    togglePin,
    clearHistory,
  ]);

  const flat = groups.flatMap((group) => group.items);
  const activeIndex = Math.min(active, Math.max(flat.length - 1, 0));
  const optionId = (index: number) => `palette-option-${index}`;

  useEffect(() => {
    document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const run = (item: Item | undefined) => {
    if (item) {
      onClose();
      item.run();
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((activeIndex + step + flat.length) % Math.max(flat.length, 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      run(flat[activeIndex]);
    }
  };

  let index = -1;

  return (
    <Overlay label={t('palette.label')} onClose={onClose} placement="top">
      <div className="bg-paper-raised w-[min(40rem,calc(100vw-2rem))] overflow-hidden rounded-md shadow-(--shadow-pop)">
        <div className="flex items-center gap-3 px-4">
          <Search aria-hidden className="text-ink-subtle size-4 shrink-0" />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={flat.length > 0 ? optionId(activeIndex) : undefined}
            aria-label={t('palette.label')}
            value={query}
            placeholder={t('palette.placeholder')}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => {
              setQuery(event.target.value);
              setPasted(undefined);
              setActive(0);
            }}
            onPaste={(event) => {
              const text = event.clipboardData.getData('text');

              if (text.includes('\n') || text.length > 80) {
                event.preventDefault();
                setQuery((text.split('\n')[0] ?? '').slice(0, 80));
                setPasted(text);
                setActive(0);
              }
            }}
            onKeyDown={onKeyDown}
            className="placeholder:text-ink-subtle h-12 min-w-0 flex-1 bg-transparent text-base focus-visible:outline-none"
          />
          <Kbd>esc</Kbd>
        </div>

        <ul
          id="palette-list"
          role="listbox"
          aria-label={t('palette.label')}
          className="max-h-[50vh] overflow-y-auto px-2 pb-2"
        >
          {groups.map((group) => (
            <li key={group.id} role="presentation">
              <ul role="group" aria-label={group.label}>
                <li role="presentation" className="text-ink-subtle px-2 pt-3 pb-1 font-mono text-[11px] font-medium">
                  {group.label}
                </li>
                {group.items.map((item) => {
                  index += 1;
                  const current = index;
                  const Icon = item.icon;

                  return (
                    // Options are driven by the combobox (aria-activedescendant), so they are not tab stops.
                    <li
                      key={item.id}
                      id={optionId(current)}
                      role="option"
                      aria-selected={current === activeIndex}
                      onMouseMove={() => {
                        setActive(current);
                      }}
                      onMouseDown={(event) => {
                        event.preventDefault();
                      }}
                      onClick={() => {
                        run(item);
                      }}
                      className={cx(
                        'flex h-9 cursor-pointer items-center gap-3 rounded-sm px-2 text-sm transition-colors duration-100',
                        current === activeIndex ? 'bg-accent-soft text-accent-ink' : 'text-ink',
                      )}
                    >
                      <Icon aria-hidden className="size-4 shrink-0" />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {current === activeIndex && (
                        <CornerDownLeft aria-hidden className="animate-fade-in size-3.5 shrink-0" />
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
          {flat.length === 0 && (
            <li role="presentation" className="text-ink-muted px-2 py-8 text-center text-sm">
              {t('palette.empty', { query: query.trim() })}
            </li>
          )}
        </ul>

        <p className="text-ink-subtle bg-paper-sunken flex items-center gap-4 px-4 py-2 font-mono text-[11px]">
          <span className="flex items-center gap-1.5">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd>
            {t('palette.hint.navigate')}
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>↵</Kbd>
            {t('palette.hint.open')}
          </span>
          <span className="ml-auto hidden sm:inline">{shortcutLabel()}</span>
        </p>
      </div>
    </Overlay>
  );
}
