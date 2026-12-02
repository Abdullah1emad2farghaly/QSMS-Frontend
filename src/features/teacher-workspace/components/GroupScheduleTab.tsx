import { CalendarClock, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { Skeleton } from '@/components/ui';
import { DAYS_OF_WEEK, type GroupWithSessionState } from '@/features/groups';
import { cn } from '@/lib/utils/cn';
import { formatWallClock } from '@/lib/utils/format-date';

import { useBusinessNow } from '../hooks/useBusinessNow';
import { useGroupSlots } from '../hooks/useTeacherGroup';
import { QueryContent } from './QueryContent';

function ScheduleSkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="space-y-2">
      <span className="sr-only">{t('dashboard.loading')}</span>
      {DAYS_OF_WEEK.map((day) => (
        <Skeleton key={day} className="h-12 w-full rounded-lg" />
      ))}
    </div>
  );
}

/**
 * The group's weekly schedule (`GET /group-schedules/{id}/slots`): one row per
 * weekday, Saturday first, with its slot (the API allows one per day) or none.
 * Wall-clock times of the school, shown as given. Read only: the School
 * Manager sets the schedule.
 */
export function GroupScheduleTab({ group }: { group: GroupWithSessionState }) {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const slots = useGroupSlots(group.id);
  const now = useBusinessNow();

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        {t('group.schedule.intro')}
      </p>

      <QueryContent
        query={slots}
        errorTitle={t('schedule.error', { ns: 'groups' })}
        skeleton={<ScheduleSkeleton />}
      >
        {(items) => {
          const active = items.filter(
            (slot) => slot.status === 'ACTIVE' && slot.groupId === group.id,
          );
          if (active.length === 0) {
            return (
              <EmptyState
                icon={CalendarClock}
                title={t('group.schedule.empty')}
                className="py-10"
              />
            );
          }
          return (
            <ol
              aria-label={t('schedule.weekLabel', { ns: 'groups' })}
              className="divide-y divide-border overflow-hidden rounded-xl border border-border"
            >
              {DAYS_OF_WEEK.map((day) => {
                const daySlots = active
                  .filter((slot) => slot.dayOfWeek === day)
                  .sort((a, b) => a.startTime.localeCompare(b.startTime));
                const isToday = day === now.dayOfWeek;
                return (
                  <li
                    key={day}
                    aria-current={isToday ? 'date' : undefined}
                    className={cn(
                      'flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3',
                      isToday ? 'bg-primary-soft/60' : 'bg-surface',
                    )}
                  >
                    <span className={cn('font-medium', isToday && 'text-primary')}>
                      {t(`days.${day}`, { ns: 'groups' })}
                      {isToday ? (
                        <span className="ms-2 text-xs font-normal text-primary">
                          {t('dashboard.today.heading')}
                        </span>
                      ) : null}
                    </span>
                    {daySlots.length === 0 ? (
                      <span className="text-sm text-muted-foreground">
                        {t('schedule.noSlot', { ns: 'groups' })}
                      </span>
                    ) : (
                      <span className="text-sm tabular-nums">
                        {daySlots
                          .map((slot) =>
                            t('schedule.range', {
                              ns: 'groups',
                              start: formatWallClock(slot.startTime, language),
                              end: formatWallClock(slot.endTime, language),
                            }),
                          )
                          .join(' · ')}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          );
        }}
      </QueryContent>
    </div>
  );
}
