import { Building2, ChevronRight, History, Inbox, School, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ORGANIZATION_ROUTES } from '../../constants/routes';
import { DashboardPanel } from './DashboardPanel';

interface Shortcut {
  id: 'profile' | 'schools' | 'requests' | 'activity';
  icon: LucideIcon;
  /** Only sections that exist get a link; planned ones say they are not available yet. */
  to: string | null;
}

/**
 * The Organization Manager sections. A link is added here when its section
 * ships.
 */
const SHORTCUTS: readonly Shortcut[] = [
  { id: 'profile', icon: Building2, to: ORGANIZATION_ROUTES.PROFILE },
  { id: 'schools', icon: School, to: ORGANIZATION_ROUTES.SCHOOLS },
  { id: 'requests', icon: Inbox, to: ORGANIZATION_ROUTES.SCHOOL_REQUESTS },
  { id: 'activity', icon: History, to: ORGANIZATION_ROUTES.ACTIVITY_LOG },
];

function ShortcutBody({ shortcut }: { shortcut: Shortcut }) {
  const { t } = useTranslation('organization');
  return (
    <>
      <span
        aria-hidden
        className={
          shortcut.to
            ? 'grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary'
            : 'grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground'
        }
      >
        <shortcut.icon className="size-[1.125rem]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">
          {t(`dashboard.shortcuts.${shortcut.id}.label`)}
        </span>
        <span className="block text-xs text-muted-foreground">
          {shortcut.to
            ? t(`dashboard.shortcuts.${shortcut.id}.description`)
            : t('dashboard.shortcuts.notYet')}
        </span>
      </span>
    </>
  );
}

export function ShortcutsPanel() {
  const { t } = useTranslation('organization');
  return (
    <DashboardPanel headingId="dashboard-shortcuts" title={t('dashboard.shortcuts.title')}>
      <ul className="-mx-2 space-y-1">
        {SHORTCUTS.map((shortcut) => (
          <li key={shortcut.id}>
            {shortcut.to ? (
              <Link
                to={shortcut.to}
                className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <ShortcutBody shortcut={shortcut} />
                <ChevronRight
                  aria-hidden
                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                />
              </Link>
            ) : (
              <div className="flex items-center gap-3 px-2 py-2 opacity-80">
                <ShortcutBody shortcut={shortcut} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </DashboardPanel>
  );
}
