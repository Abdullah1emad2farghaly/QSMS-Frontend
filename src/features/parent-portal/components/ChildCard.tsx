import { CalendarDays, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { StudentStatusBadge, type StudentWithGroup } from '@/features/students';
import { formatCalendarDate } from '@/lib/utils/format-date';

import { PARENT_AREA_ROUTES } from '../constants/routes';

/**
 * One child as the API lists it: name, status, the group they are in now
 * (or that they are in none) and the date they joined the school. The whole
 * card opens the child's page; the name is the real link.
 */
export function ChildCard({ child, language }: { child: StudentWithGroup; language: string }) {
  const { t } = useTranslation('parentPortal');

  return (
    <li className="group/card relative flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 transition-colors hover:border-primary/40 hover:bg-primary-soft/30">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 text-base font-semibold [overflow-wrap:anywhere]">
          <Link
            to={PARENT_AREA_ROUTES.child(child.id)}
            className="group-hover/card:text-primary after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {child.fullName}
          </Link>
        </h3>
        <StudentStatusBadge status={child.status} />
      </div>
      <dl className="space-y-2 text-sm">
        <div className="flex min-w-0 items-center gap-2">
          <dt>
            <Users aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">{t('dashboard.children.group')}</span>
          </dt>
          <dd className="min-w-0 break-words">
            {child.groupName ?? (
              <span className="text-muted-foreground">{t('dashboard.children.noGroup')}</span>
            )}
          </dd>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <dt>
            <CalendarDays aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">{t('dashboard.children.joinDate')}</span>
          </dt>
          <dd className="text-muted-foreground">
            <time dateTime={child.joinDate}>
              {t('dashboard.children.joined', {
                date: formatCalendarDate(child.joinDate, language, 'medium'),
              })}
            </time>
          </dd>
        </div>
      </dl>
    </li>
  );
}
