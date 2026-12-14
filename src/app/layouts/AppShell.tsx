import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet, useLocation } from 'react-router';

import { homeForSession } from '@/app/router/role-home';
import { BrandMark, PreferenceControls } from '@/components/shared';
import { Sheet, Tooltip, TooltipProvider } from '@/components/ui';
import { AccountChip, ContextSwitcher, useAuth } from '@/features/auth';
import { NotificationBell } from '@/features/notifications';
import { cn } from '@/lib/utils/cn';
import { useShellStore } from '@/stores/shell.store';

import { Breadcrumbs } from './Breadcrumbs';
import { navigationFor, type NavSection } from './navigation';

interface SidebarNavProps {
  sections: NavSection[];
  collapsed: boolean;
  /** Called when a link is chosen (closes the mobile drawer, even for the current page). */
  onNavigate?: () => void;
}

function SidebarNav({ sections, collapsed, onNavigate }: SidebarNavProps) {
  const { t } = useTranslation('shell');

  return (
    <nav aria-label={t('nav.primary')} className="flex-1 overflow-y-auto px-3 py-4">
      {sections.map((section) => (
        <div key={section.id} className="mb-6 last:mb-0">
          <p
            className={cn(
              'mb-2 px-3 text-xs font-medium text-muted-foreground',
              collapsed && 'sr-only',
            )}
          >
            {t(section.labelKey)}
          </p>
          <ul className="space-y-1">
            {section.items.map((item) => (
              <li key={item.to}>
                <Tooltip content={t(item.labelKey)} side="right" disabled={!collapsed}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                        isActive
                          ? 'bg-primary-soft text-primary'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        collapsed && 'justify-center px-0',
                      )
                    }
                  >
                    <item.icon aria-hidden className="size-[1.125rem] shrink-0" />
                    <span className={cn('truncate', collapsed && 'sr-only')}>
                      {t(item.labelKey)}
                    </span>
                  </NavLink>
                </Tooltip>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/**
 * Layout of every signed-in business area: sidebar (collapsible on desktop,
 * a drawer from the inline-start edge on phones and tablets), a header with
 * breadcrumbs, the notifications bell, the role/entity switcher, preferences
 * and the account menu, and the page in <main>. The sidebar lists only the ACTIVE role's pages.
 */
export function AppShell() {
  const { t } = useTranslation('shell');
  const { session } = useAuth();
  const location = useLocation();
  const collapsed = useShellStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useShellStore((state) => state.toggleSidebar);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // A navigation (including from inside the drawer) closes the drawer.
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  if (!session) return null;
  const sections = navigationFor(session);
  const homePath = homeForSession(session);

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex min-h-dvh bg-background">
        <a
          href="#main"
          className="sr-only z-[70] rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
        >
          {t('nav.skipToContent')}
        </a>

        <aside
          className={cn(
            'sticky top-0 hidden h-dvh shrink-0 flex-col border-e border-border bg-surface transition-[width] duration-200 lg:flex',
            collapsed ? 'w-[4.5rem]' : 'w-64',
          )}
        >
          <div
            className={cn(
              'flex h-16 items-center border-b border-border',
              collapsed ? 'justify-center' : 'px-5',
            )}
          >
            {collapsed ? <BrandMark className="[&>span]:sr-only" /> : <BrandMark />}
          </div>
          <SidebarNav sections={sections} collapsed={collapsed} />
          <div className="border-t border-border p-3">
            <Tooltip content={t('nav.expand')} side="right" disabled={!collapsed}>
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label={collapsed ? t('nav.expand') : t('nav.collapse')}
                aria-expanded={!collapsed}
                className={cn(
                  'flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  collapsed && 'justify-center px-0',
                )}
              >
                {collapsed ? (
                  <PanelLeftOpen aria-hidden className="size-[1.125rem] rtl:-scale-x-100" />
                ) : (
                  <PanelLeftClose aria-hidden className="size-[1.125rem] rtl:-scale-x-100" />
                )}
                <span className={cn(collapsed && 'sr-only')}>{t('nav.collapse')}</span>
              </button>
            </Tooltip>
          </div>
        </aside>

        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen} title={t('nav.menu')}>
          <div className="flex h-16 items-center border-b border-border px-5">
            <BrandMark />
          </div>
          <SidebarNav
            sections={sections}
            collapsed={false}
            onNavigate={() => setDrawerOpen(false)}
          />
          <div className="border-t border-border p-4">
            <PreferenceControls />
          </div>
        </Sheet>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-background/90 px-3 backdrop-blur sm:gap-3 sm:px-6">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t('nav.openMenu')}
              aria-expanded={drawerOpen}
              className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:hidden"
            >
              <Menu aria-hidden className="size-5" />
            </button>
            <Breadcrumbs homePath={homePath} className="flex-1" />
            <NotificationBell />
            <ContextSwitcher />
            <PreferenceControls className="hidden md:flex" />
            <AccountChip />
          </header>

          <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">
            <Outlet />
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
