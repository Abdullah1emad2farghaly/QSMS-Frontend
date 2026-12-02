import { Activity, BookOpenText, GraduationCap, UsersRound, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import type { SchoolDashboard } from '../../types/school.types';

interface Figure {
  id: keyof SchoolDashboard['statistics'];
  icon: LucideIcon;
  /** The live figure: highlighted while at least one group is in session. */
  live?: boolean;
}

/** Live first (what is happening now), then who and what the school counts. */
const FIGURES: readonly Figure[] = [
  { id: 'groupsWithOpenSession', icon: Activity, live: true },
  { id: 'activeStudents', icon: GraduationCap },
  { id: 'activeTeachers', icon: BookOpenText },
  { id: 'activeGroups', icon: UsersRound },
];

/**
 * The school's general counts, each exactly as returned (a real 0 is 0). Hints
 * say what each count includes, in the API's own terms.
 */
export function SchoolAtAGlance({
  statistics,
  language,
}: {
  statistics: SchoolDashboard['statistics'];
  language: string;
}) {
  const { t } = useTranslation('schools');

  return (
    <section aria-labelledby="dashboard-glance">
      <h2 id="dashboard-glance" className="sr-only">
        {t('dashboard.glance.heading')}
      </h2>
      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border shadow-card sm:grid-cols-2 lg:grid-cols-4">
        {FIGURES.map(({ id, icon: Icon, live }) => {
          const value = statistics[id];
          const highlighted = live && value > 0;
          return (
            <div
              key={id}
              className={cn(
                'relative flex min-w-0 gap-4 bg-surface px-5 py-5',
                highlighted && 'bg-primary-soft/60',
              )}
            >
              {highlighted ? (
                <span aria-hidden className="absolute inset-y-0 start-0 w-1 bg-primary" />
              ) : null}
              <span
                aria-hidden
                className={cn(
                  'flex size-10 shrink-0 items-center justify-center rounded-xl',
                  highlighted
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                <Icon className="size-5" />
              </span>
              <div className="min-w-0">
                <dt className="text-sm text-muted-foreground">
                  {t(`dashboard.glance.${id}.label`)}
                </dt>
                <dd className="mt-1 text-3xl leading-tight font-semibold tracking-tight tabular-nums">
                  {formatNumber(value, language)}
                </dd>
                <dd className="mt-1 text-xs text-pretty text-muted-foreground">
                  {live && value === 0
                    ? t('dashboard.glance.groupsWithOpenSession.none')
                    : t(`dashboard.glance.${id}.hint`)}
                </dd>
              </div>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
