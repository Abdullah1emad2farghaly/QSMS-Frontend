import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useMatches } from 'react-router';

import { useAuth, useEntityLabels } from '@/features/auth';
import { i18n, translate } from '@/lib/i18n';
import { cn } from '@/lib/utils/cn';

interface CrumbHandle {
  /** Translation key with its namespace, e.g. `shell:nav.organizationProfile`. */
  crumb: string;
}

function isCrumbHandle(handle: unknown): handle is CrumbHandle {
  return (
    typeof handle === 'object' &&
    handle !== null &&
    typeof (handle as CrumbHandle).crumb === 'string'
  );
}

/**
 * Where the page sits: the active context (entity name) first, then one crumb
 * per matched route that declares `handle.crumb`. The last crumb is the
 * current page; on phones only it is shown.
 */
export function Breadcrumbs({ homePath, className }: { homePath: string; className?: string }) {
  const { t } = useTranslation('shell');
  const matches = useMatches();
  const { session } = useAuth();
  const labels = useEntityLabels(session?.activeEntity ? [session.activeEntity] : []);

  const crumbs = matches
    .filter((match) => isCrumbHandle(match.handle))
    .map((match) => {
      const { crumb } = match.handle as CrumbHandle;
      return { path: match.pathname, label: i18n.exists(crumb) ? translate(crumb) : crumb };
    });

  const root = session?.activeEntity ? labels.label(session.activeEntity).title : null;
  const items = [...(root ? [{ path: homePath, label: root }] : []), ...crumbs];
  if (items.length === 0) return <div className={className} />;

  return (
    <nav aria-label={t('nav.breadcrumbs')} className={cn('min-w-0', className)}>
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li
              key={`${item.path}-${index}`}
              className={cn('flex min-w-0 items-center gap-1.5', !last && 'hidden md:flex')}
            >
              {index > 0 ? (
                <ChevronRight
                  aria-hidden
                  className="size-3.5 shrink-0 text-muted-foreground rtl:rotate-180"
                />
              ) : null}
              {last ? (
                <span aria-current="page" className="truncate font-medium">
                  {item.label}
                </span>
              ) : (
                <Link
                  to={item.path}
                  className="truncate rounded-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
