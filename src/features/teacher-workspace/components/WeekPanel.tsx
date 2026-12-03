import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { QueryContent, type SectionQuery } from '@/components/feedback';
import { Skeleton } from '@/components/ui';
import type { DayOfWeek } from '@/features/groups';
import { cn } from '@/lib/utils/cn';
import { formatWallClock } from '@/lib/utils/format-date';

import { TEACHER_AREA_ROUTES } from '../constants/routes';
import type { OwnScheduleItem } from '../types/teacher-workspace.types';
import { buildWeek } from '../utils/teaching-day';

function WeekSkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{t('dashboard.loading')}</span>
      {[0, 1, 2, 3, 4, 5, 6].map((row) => (
        <div key={row} className="flex items-center gap-3">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 flex-1" />
        </div>
      ))}
    </div>
  );
}

/**
 * The weekly schedule at the active school, Saturday first (the API's week),
 * today marked. Slots are the school's local wall-clock times, shown as given.
 */
export function WeekPanel({
  query,
  today,
  language,
}: {
  query: SectionQuery<OwnScheduleItem[]>;
  today: DayOfWeek;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');

  return (
    <section
      aria-labelledby="teacher-week"
      className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="teacher-week" className="text-lg font-semibold">
          {t('dashboard.week.heading')}
        </h2>
        <Link
          to={TEACHER_AREA_ROUTES.SCHEDULE}
          className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {t('dashboard.week.viewSchedule')}
          <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      </div>

      <QueryContent
        query={query}
        errorTitle={t('dashboard.week.errorTitle')}
        skeleton={<WeekSkeleton />}
      >
        {(schedule) => (
          <ol className="space-y-1">
            {buildWeek(schedule).map(({ day, slots }) => {
              const isToday = day === today;
              return (
                <li
                  key={day}
                  aria-current={isToday ? 'date' : undefined}
                  className={cn(
                    'flex gap-3 rounded-lg px-3 py-2.5',
                    isToday && 'bg-primary-soft/70 ring-1 ring-primary/25',
                  )}
                >
                  <div className="w-20 shrink-0">
                    <p className={cn('text-sm font-medium', isToday && 'text-primary')}>
                      {t(`days.${day}`, { ns: 'groups' })}
                    </p>
                    {isToday ? (
                      <p className="text-xs text-primary">{t('dashboard.today.heading')}</p>
                    ) : null}
                  </div>
                  {slots.length === 0 ? (
                    <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                      {t('dashboard.week.free')}
                    </p>
                  ) : (
                    <ul className="min-w-0 flex-1 space-y-1 text-sm">
                      {slots.map((slot) => (
                        <li key={slot.id} className="break-words">
                          <Link
                            to={TEACHER_AREA_ROUTES.group(slot.groupId, 'schedule')}
                            className="rounded-sm hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                          >
                            {t('dashboard.week.slot', {
                              time: formatWallClock(slot.startTime, language),
                              group: slot.groupName,
                            })}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </QueryContent>
    </section>
  );
}
