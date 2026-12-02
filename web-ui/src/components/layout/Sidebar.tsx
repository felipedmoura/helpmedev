import { useState } from 'react';
import {
  ArrowLeft,
  Bot,
  ChevronRight,
  Gauge,
  GraduationCap,
  Home,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Route,
  Search,
  LayoutGrid,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation } from 'react-router';

import { ResourceSectionInfo, resourceSections } from '_enums/ExternalResource/ResourceSection';
import { ToolCategoryGroups, ToolCategoryInfo, toolCategoryGroups, type ToolCategory } from '_enums/Tool/ToolCategory';
import { shortcutLabel } from '_features/Command/palette-context';
import { usePalette } from '_features/Command/palette-context';
import { LocaleSwitcher } from '_features/Common/LocaleSwitcher';
import { ThemeToggle } from '_features/Common/ThemeToggle';
import { categoriesInUse, toolsInCategory } from '_features/Tools/registry';
import { toolNamespace, type ToolManifest } from '_features/Tools/types';
import { categoryPath, homePath, toolPath, toolsPath } from '_hooks/app/links';
import { usePreferences } from '_state/preferences-context';
import { useToolLists, useUsage } from '_state/usage-context';
import { Button, Eyebrow, Kbd } from '_ui';
import { cx } from '_utils/cx';

/** Wordmark letters (ASCII), so each one can join the hover wave; the accent letters keep their colour. */
const wordmark = [
  ...['h', 'e', 'l', 'p'].map((char) => ({ char, accent: false })),
  ...['m', 'e'].map((char) => ({ char, accent: true })),
  ...['d', 'e', 'v'].map((char) => ({ char, accent: false })),
];

/**
 * Logo: the `›_` prompt blinks on its own, and on hover the tile tilts and glows, the chevron
 * slides forward and the wordmark does a letter-by-letter wave.
 */
export function Brand({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();

  return (
    <Link
      to={homePath}
      aria-label={t('app.home')}
      className="group animate-pop-in flex shrink-0 items-center gap-2 active:scale-95"
    >
      <span
        aria-hidden
        className="bg-ink text-paper group-hover:bg-accent group-hover:text-on-accent flex size-8 items-center justify-center rounded-sm font-mono text-sm font-semibold transition-[background-color,color,transform,box-shadow] duration-300 ease-(--ease-snap) group-hover:scale-110 group-hover:-rotate-6 group-hover:shadow-[0_0_0_4px_var(--accent-soft)]"
      >
        <span className="inline-block transition-transform duration-300 ease-(--ease-snap) group-hover:translate-x-0.5">
          ›
        </span>
        <span className="animate-blink">_</span>
      </span>
      {!compact && (
        <span aria-hidden className="text-lg font-extrabold tracking-[-0.03em]">
          {wordmark.map(({ char, accent }, index) => (
            <span
              key={index}
              style={{ animationDelay: `${String(index * 45)}ms` }}
              className={cx('group-hover:animate-wave inline-block', accent && 'text-accent-ink')}
            >
              {char}
            </span>
          ))}
        </span>
      )}
    </Link>
  );
}

const itemClass =
  (collapsed: boolean, highlight: boolean) =>
  ({ isActive }: { isActive: boolean }) =>
    cx(
      'group relative flex h-7 items-center gap-2.5 rounded-sm text-sm transition-[background-color,color,transform] duration-200',
      'before:bg-accent before:absolute before:top-1.5 before:bottom-1.5 before:left-0 before:w-0.5 before:origin-center before:scale-y-0 before:rounded-full before:transition-transform before:duration-300',
      collapsed ? 'justify-center' : 'px-2',
      isActive && highlight
        ? 'bg-accent-soft text-accent-ink before:scale-y-100 font-medium'
        : 'text-ink-muted hover:bg-paper-sunken hover:text-ink',
      !collapsed && 'hover:translate-x-0.5',
    );

function NavItem({
  to,
  icon: Icon,
  label,
  collapsed,
  end,
  highlight = true,
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  collapsed: boolean;
  end?: boolean;
  /** Adaptive lists (Pinned, Recent) do not highlight: only the fixed structure marks the current page. */
  highlight?: boolean;
}) {
  return (
    <NavLink to={to} end={end} title={collapsed ? label : undefined} className={itemClass(collapsed, highlight)}>
      <Icon aria-hidden className="size-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
      <span className={collapsed ? 'sr-only' : 'truncate'}>{label}</span>
    </NavLink>
  );
}

function ToolNavItem({
  tool,
  collapsed,
  highlight = true,
}: {
  tool: ToolManifest;
  collapsed: boolean;
  highlight?: boolean;
}) {
  const { t } = useTranslation(toolNamespace(tool.id));

  return (
    <NavItem to={toolPath(tool.id)} icon={tool.icon} label={t('name')} collapsed={collapsed} highlight={highlight} />
  );
}

function NavSection({
  label,
  collapsed,
  action,
  children,
}: {
  label: string;
  collapsed: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={label} className="flex flex-col gap-0.5">
      {!collapsed && (
        <div className="flex h-5 items-center justify-between px-2">
          <Eyebrow>{label}</Eyebrow>
          {action}
        </div>
      )}
      <ul className="flex flex-col gap-0.5">{children}</ul>
    </section>
  );
}

function SearchTrigger({ collapsed }: { collapsed: boolean }) {
  const { t } = useTranslation();
  const palette = usePalette();

  return (
    <button
      type="button"
      onClick={palette.open}
      title={collapsed ? t('palette.trigger') : undefined}
      className={cx(
        'bg-paper-sunken text-ink-muted hover:text-ink flex h-9 w-full cursor-pointer items-center gap-2 rounded-sm text-sm transition-colors',
        collapsed ? 'justify-center' : 'px-2.5',
      )}
    >
      <Search aria-hidden className="size-4 shrink-0" />
      <span className={collapsed ? 'sr-only' : 'flex-1 truncate text-left'}>{t('palette.trigger')}</span>
      {!collapsed && <Kbd>{shortcutLabel()}</Kbd>}
    </button>
  );
}

/** Tools view of the sidebar: back to the menu, then Pinned/Recent and the categories with their tools. */
function ToolsNav({ collapsed, onBack }: { collapsed: boolean; onBack: () => void }) {
  const { t } = useTranslation();
  const { clearHistory } = useUsage();
  const lists = useToolLists({ recent: 3 });
  const { pathname } = useLocation();
  // Categories the user opened or closed by hand; otherwise only the one holding the current page is open.
  const [expanded, setExpanded] = useState<Partial<Record<ToolCategory, boolean>>>({});
  const activeCategory = categoriesInUse.find(
    (category) =>
      pathname === categoryPath(category) || toolsInCategory(category).some((tool) => pathname === toolPath(tool.id)),
  );
  const pinnedIds = new Set(lists.pinned.map((tool) => tool.id));
  const recent = lists.recent.filter((tool) => !pinnedIds.has(tool.id));

  return (
    <nav aria-label={t('nav.primary')} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <button
          type="button"
          onClick={onBack}
          title={collapsed ? t('nav.backToMenu') : undefined}
          className={cx(
            'text-ink-muted hover:bg-paper-sunken hover:text-ink focus-visible:ring-accent/40 flex h-7 w-full cursor-pointer items-center gap-2.5 rounded-sm text-sm transition-colors focus-visible:ring-4 focus-visible:outline-none',
            collapsed ? 'justify-center' : 'px-2',
          )}
        >
          <ArrowLeft aria-hidden className="size-4 shrink-0" />
          <span className={collapsed ? 'sr-only' : 'truncate'}>{t('nav.backToMenu')}</span>
        </button>
        <NavItem to={toolsPath} end icon={LayoutGrid} label={t('nav.allTools')} collapsed={collapsed} />
      </div>

      {lists.pinned.length > 0 && (
        <NavSection label={t('nav.pinned')} collapsed={collapsed}>
          {lists.pinned.map((tool) => (
            <li key={tool.id}>
              <ToolNavItem tool={tool} collapsed={collapsed} highlight={false} />
            </li>
          ))}
        </NavSection>
      )}

      {recent.length > 0 && (
        <NavSection
          label={t('nav.recent')}
          collapsed={collapsed}
          action={
            <button
              type="button"
              onClick={clearHistory}
              className="text-ink-subtle hover:text-ink cursor-pointer font-mono text-[11px] underline-offset-2 hover:underline"
            >
              {t('nav.clearHistory')}
            </button>
          }
        >
          {recent.map((tool) => (
            <li key={tool.id}>
              <ToolNavItem tool={tool} collapsed={collapsed} highlight={false} />
            </li>
          ))}
        </NavSection>
      )}

      {toolCategoryGroups.map((group) => {
        const members = categoriesInUse.filter((category) => ToolCategoryGroups[group].includes(category));

        if (members.length === 0) {
          return null;
        }

        return (
          <div key={group} role="group" aria-label={t(`nav.groups.${group}`)} className="flex flex-col gap-1">
            {collapsed ? (
              <hr className="border-line mx-2" />
            ) : (
              <div className="px-2">
                <Eyebrow>{t(`nav.groups.${group}`)}</Eyebrow>
              </div>
            )}
            {members.map((category) => {
              const name = t(`categories.${category}.name`);
              const Icon = ToolCategoryInfo[category].icon;
              const categoryTools = toolsInCategory(category);
              const open = (expanded[category] ?? category === activeCategory) && !collapsed;

              // The icon rail has no room for lists: one icon per category opens its page.
              if (collapsed) {
                return (
                  <ul key={category}>
                    <li>
                      <NavItem to={categoryPath(category)} icon={Icon} label={name} collapsed />
                    </li>
                  </ul>
                );
              }

              return (
                <section key={category} aria-label={name} className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`nav-${category}`}
                    onClick={() => {
                      setExpanded((current) => {
                        if (open) {
                          return { ...current, [category]: false };
                        }

                        // Categories of the same section may stay open together; opening one from another section closes the rest.
                        const siblings = ToolCategoryGroups[group];
                        const closed = Object.fromEntries(
                          categoriesInUse.filter((other) => !siblings.includes(other)).map((other) => [other, false]),
                        );

                        return { ...current, ...closed, [category]: true };
                      });
                    }}
                    className="text-ink-muted hover:bg-paper-sunken hover:text-ink focus-visible:ring-accent/40 group flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2 text-sm font-medium transition-colors focus-visible:ring-4 focus-visible:outline-none"
                  >
                    <Icon aria-hidden className="size-4 shrink-0" />
                    <span className="flex-1 truncate text-left">{name}</span>
                    <span className="text-ink-subtle font-mono text-[11px]">{categoryTools.length}</span>
                    <ChevronRight
                      aria-hidden
                      className={cx(
                        'text-ink-subtle size-3.5 shrink-0 transition-transform duration-200',
                        open && 'rotate-90',
                      )}
                    />
                  </button>
                  {/* Always mounted so the height can animate (0fr → 1fr); closed content is inert and hidden from assistive tech. */}
                  <div
                    aria-hidden={!open}
                    inert={!open}
                    className={cx(
                      'grid transition-[grid-template-rows,opacity] duration-300 ease-(--ease-snap) motion-reduce:transition-none',
                      open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                    )}
                  >
                    <ul
                      id={`nav-${category}`}
                      className="border-line ml-4 flex min-h-0 flex-col gap-0.5 overflow-hidden border-l pl-1.5"
                    >
                      <li>
                        <NavLink
                          to={categoryPath(category)}
                          end
                          className="text-ink-subtle hover:text-ink flex h-7 items-center px-2 font-mono text-[11px] hover:underline"
                        >
                          {t('nav.viewAll')}
                        </NavLink>
                      </li>
                      {categoryTools.map((tool) => (
                        <li key={tool.id}>
                          <ToolNavItem tool={tool} collapsed={false} />
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

/** Main view of the sidebar: the areas of the site in three groups separated by dividers. "All tools" opens the tools view. */
function MainNav({ collapsed }: { collapsed: boolean }) {
  const { t } = useTranslation();
  const groups: { to: string; icon: LucideIcon; label: string; end?: boolean }[][] = [
    [
      { to: homePath, icon: Home, label: t('nav.home'), end: true },
      { to: toolsPath, icon: LayoutGrid, label: t('nav.allTools'), end: true },
    ],
    [
      ...resourceSections.map((section) => ({
        to: ResourceSectionInfo[section].path,
        icon: ResourceSectionInfo[section].icon,
        label: t(`resources.sections.${section}.name`),
      })),
      { to: '/learn', icon: GraduationCap, label: t('learn.name') },
      { to: '/roadmap', icon: Route, label: t('roadmap.name') },
    ],
    [
      { to: '/agents', icon: Bot, label: t('agents.name') },
      { to: '/assistant', icon: MessageSquareText, label: t('assistant.name') },
      { to: '/benchmark', icon: Gauge, label: t('benchmark.name') },
    ],
  ];

  return (
    <nav aria-label={t('nav.primary')} className="flex flex-col gap-2">
      {groups.map((items, index) => (
        <div key={index} className="flex flex-col gap-2">
          {index > 0 && <hr className="border-line mx-2" />}
          <ul className="flex flex-col gap-0.5">
            {items.map((item) => (
              <li key={item.to}>
                <NavItem {...item} collapsed={collapsed} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

const inToolsArea = (pathname: string) => pathname.startsWith(toolsPath) || pathname.startsWith('/categories/');

/**
 * Navigation body shared by the desktop sidebar and the mobile drawer. It starts as the short menu of areas; inside
 * the tools area (`/tools`, a category, a tool) it becomes the tools view, with a way back to the menu. "Back" does
 * not navigate: it hides the tools view for the page being shown, and any navigation re-evaluates it.
 */
export function SidebarNav({ collapsed = false }: { collapsed?: boolean }) {
  const { pathname } = useLocation();
  const [backAt, setBackAt] = useState<string | null>(null);

  if (inToolsArea(pathname) && backAt !== pathname) {
    return (
      <ToolsNav
        collapsed={collapsed}
        onBack={() => {
          setBackAt(pathname);
        }}
      />
    );
  }

  return <MainNav collapsed={collapsed} />;
}

/** Desktop sidebar (≥lg). Collapses to an icon rail; the choice is remembered. */
export function Sidebar() {
  const { t } = useTranslation();
  const { sidebarCollapsed, setSidebarCollapsed } = usePreferences();
  const ToggleIcon = sidebarCollapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = t(sidebarCollapsed ? 'nav.expand' : 'nav.collapse');

  return (
    <aside
      className={cx(
        'bg-paper-raised sticky top-0 z-30 hidden h-dvh shrink-0 flex-col gap-4 px-3 py-4 transition-[width] lg:flex',
        sidebarCollapsed ? 'w-16' : 'w-80',
      )}
    >
      <div className={cx('flex items-center', sidebarCollapsed ? 'justify-center' : 'px-1')}>
        <Brand compact={sidebarCollapsed} />
      </div>
      <SearchTrigger collapsed={sidebarCollapsed} />
      <div className="scroll-clean -mx-1 flex-1 overflow-y-auto px-1">
        <SidebarNav collapsed={sidebarCollapsed} />
      </div>
      <div className={cx('flex items-center gap-1', sidebarCollapsed ? 'flex-col' : 'justify-between')}>
        <LocaleSwitcher compact={sidebarCollapsed} />
        <div className={cx('flex items-center gap-1', sidebarCollapsed && 'flex-col')}>
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            aria-label={toggleLabel}
            title={toggleLabel}
            aria-pressed={sidebarCollapsed}
            onClick={() => {
              setSidebarCollapsed(!sidebarCollapsed);
            }}
          >
            <ToggleIcon aria-hidden className="size-4" />
          </Button>
        </div>
      </div>
    </aside>
  );
}
