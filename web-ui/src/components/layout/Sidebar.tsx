import { Home, PanelLeftClose, PanelLeftOpen, Search, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router';

import { ResourceSectionInfo, resourceSections } from '_enums/ExternalResource/ResourceSection';
import { ToolCategoryInfo } from '_enums/Tool/ToolCategory';
import { shortcutLabel } from '_features/Command/palette-context';
import { usePalette } from '_features/Command/palette-context';
import { LocaleSwitcher } from '_features/Common/LocaleSwitcher';
import { ThemeToggle } from '_features/Common/ThemeToggle';
import { categoriesInUse, toolsInCategory } from '_features/Tools/registry';
import { toolNamespace, type ToolManifest } from '_features/Tools/types';
import { categoryPath, homePath, toolPath } from '_hooks/app/links';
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

/**
 * Navigation body shared by the desktop sidebar and the mobile drawer. The
 * structure (categories, sections) is fixed; only "Pinned" and "Recent" adapt.
 */
export function SidebarNav({ collapsed = false }: { collapsed?: boolean }) {
  const { t } = useTranslation();
  const { clearHistory } = useUsage();
  const lists = useToolLists({ recent: 3 });
  const pinnedIds = new Set(lists.pinned.map((tool) => tool.id));
  const recent = lists.recent.filter((tool) => !pinnedIds.has(tool.id));

  return (
    <nav aria-label={t('nav.primary')} className="flex flex-col gap-3">
      <ul>
        <li>
          <NavItem to={homePath} end icon={Home} label={t('nav.allTools')} collapsed={collapsed} />
        </li>
      </ul>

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

      {categoriesInUse.map((category) => {
        const name = t(`categories.${category}.name`);
        const Icon = ToolCategoryInfo[category].icon;

        return (
          <section key={category} aria-label={name} className="flex flex-col gap-0.5">
            {!collapsed && (
              <div className="flex h-5 items-center px-2">
                <Link
                  to={categoryPath(category)}
                  className="text-ink-subtle hover:text-ink font-mono text-[11px] font-medium"
                >
                  {name}
                </Link>
              </div>
            )}
            <ul className="flex flex-col gap-0.5">
              {collapsed && (
                <li aria-hidden className="text-ink-subtle flex h-5 items-center justify-center">
                  <Icon className="size-3" />
                </li>
              )}
              {toolsInCategory(category).map((tool) => (
                <li key={tool.id}>
                  <ToolNavItem tool={tool} collapsed={collapsed} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <NavSection label={t('nav.explore')} collapsed={collapsed}>
        {resourceSections.map((section) => (
          <li key={section}>
            <NavItem
              to={ResourceSectionInfo[section].path}
              icon={ResourceSectionInfo[section].icon}
              label={t(`resources.sections.${section}.name`)}
              collapsed={collapsed}
            />
          </li>
        ))}
      </NavSection>
    </nav>
  );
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
        sidebarCollapsed ? 'w-16' : 'w-64',
      )}
    >
      <div className={cx('flex items-center', sidebarCollapsed ? 'justify-center' : 'px-1')}>
        <Brand compact={sidebarCollapsed} />
      </div>
      <SearchTrigger collapsed={sidebarCollapsed} />
      <div className="-mx-1 flex-1 overflow-y-auto px-1">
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
