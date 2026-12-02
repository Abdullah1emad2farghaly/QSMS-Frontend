import { CalendarClock, Clock3, UsersRound, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import { LiveBadge, Skeleton } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { BUSINESS_TIME_ZONE, DAYS_OF_WEEK } from '@/features/groups';
import { cn } from '@/lib/utils/cn';
import { formatWallClock } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { QueryContent } from '../components/QueryContent';
import { TEACHER_AREA_ROUTES } from '../constants/routes';
import { useBusinessNow } from '../hooks/useBusinessNow';
import { useMyGroups, useMySchedule } from '../hooks/useTeacherDashboard';
import type { OwnScheduleItem } from '../types/teacher-workspace.types';
import { slotMinutes } from '../utils/session-rules';
import { buildWeek } from '../utils/teaching-day';

function ScheduleSkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">{t('dashboard.loading')}</span>
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
        {DAYS_OF_WEEK.map((day) => (
          <Skeleton key={day} className="h-40 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

/**
 * Three figures computed from the COMPLETE schedule of the active school:
 * the slots, the groups they belong to, and their total length (each slot's
 * end minus its start, as the API gives them).
 */
function WeekSummary({ schedule, language }: { schedule: OwnScheduleItem[]; language: string }) {
  const { t } = useTranslation('teacherWorkspace');
  const minutes = schedule.reduce(
    (sum, slot) => sum + slotMinutes(slot.startTime, slot.endTime),
    0,
  );
  const hours = new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(minutes / 60);
  const figures: { id: string; icon: LucideIcon; label: string; value: string }[] = [
    {
      id: 'slots',
      icon: CalendarClock,
      label: t('schedule.summary.slots'),
      value: formatNumber(schedule.length, language),
    },
    {
      id: 'groups',
      icon: UsersRound,
      label: t('schedule.summary.groups'),
      value: formatNumber(new Set(schedule.map((slot) => slot.groupId)).size, language),
    },
    {
      id: 'hours',
      icon: Clock3,
      label: t('schedule.summary.hours'),
      value: t('schedule.hours', { hours }),
    },
  ];

  return (
    <section aria-labelledby="teacher-schedule-summary" className="mb-6">
      <h2 id="teacher-schedule-summary" className="sr-only">
        {t('schedule.summary.heading')}
      </h2>
      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border shadow-card sm:grid-cols-3">
        {figures.map(({ id, icon: Icon, label, value }) => (
          <div key={id} className="flex min-w-0 items-center gap-4 bg-surface px-5 py-4">
            <span
              aria-hidden
              className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"
            >
              <Icon className="size-5" />
            </span>
            <div className="min-w-0">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-2xl leading-tight font-semibold tracking-tight tabular-nums">
                {value}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * The Teacher's weekly schedule at the active school (`GET /group-schedules/mine`,
 * kept to the school): seven days, Saturday first, each slot opening its
 * group's schedule. On wide screens the days stand side by side; on phones and
 * tablets they stack. Times are the school's wall clock, shown as given.
 */
export default function TeacherSchedulePage() {
  const { t, i18n } = useTranslation('teacherWorkspace');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { session } = useAuth();
  const schedule = useMySchedule();
  const groups = useMyGroups();
  const now = useBusinessNow();
  const school = session?.activeEntity?.name ?? null;
  const liveGroups = new Set(
    (groups.data ?? []).filter((group) => group.sessionState === 'OPEN').map((group) => group.id),
  );

  return (
    <PageContainer>
      <PageHeader
        title={t('schedule.title')}
        description={
          school ? t('schedule.description', { school }) : t('schedule.descriptionNoSchool')
        }
      />

      <QueryContent
        query={schedule}
        errorTitle={t('dashboard.week.errorTitle')}
        skeleton={<ScheduleSkeleton />}
      >
        {(slots) =>
          slots.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface shadow-card">
              <EmptyState
                icon={CalendarClock}
                title={t('schedule.emptyTitle')}
                description={t('schedule.emptyDescription')}
              />
            </div>
          ) : (
            <>
              <WeekSummary schedule={slots} language={language} />
              <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
                {buildWeek(slots).map(({ day, slots: daySlots }) => {
                  const isToday = day === now.dayOfWeek;
                  return (
                    <li
                      key={day}
                      aria-current={isToday ? 'date' : undefined}
                      className={cn(
                        'flex min-w-0 flex-col rounded-xl border bg-surface p-3 shadow-xs',
                        isToday ? 'border-primary/40 ring-1 ring-primary/20' : 'border-border',
                      )}
                    >
                      <h2 className={cn('mb-3 text-sm font-semibold', isToday && 'text-primary')}>
                        {t(`days.${day}`, { ns: 'groups' })}
                        {isToday ? (
                          <span className="ms-2 text-xs font-normal">
                            {t('dashboard.today.heading')}
                          </span>
                        ) : null}
                      </h2>
                      {daySlots.length === 0 ? (
                        <p className="text-sm text-muted-foreground">{t('dashboard.week.free')}</p>
                      ) : (
                        <ul className="space-y-2">
                          {daySlots.map((slot) => (
                            <li key={slot.id}>
                              <Link
                                to={TEACHER_AREA_ROUTES.group(slot.groupId, 'schedule')}
                                className="block rounded-lg border-s-4 border-primary bg-primary-soft/50 px-3 py-2 hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                              >
                                <span className="block text-xs text-muted-foreground tabular-nums">
                                  {t('schedule.range', {
                                    ns: 'groups',
                                    start: formatWallClock(slot.startTime, language),
                                    end: formatWallClock(slot.endTime, language),
                                  })}
                                </span>
                                <span className="block text-sm font-medium break-words">
                                  {slot.groupName}
                                </span>
                                {isToday && liveGroups.has(slot.groupId) ? (
                                  <LiveBadge
                                    label={t('sessionState.OPEN', { ns: 'groups' })}
                                    className="mt-1.5"
                                  />
                                ) : null}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ol>
              <p className="mt-6 text-xs text-pretty text-muted-foreground">
                {t('session.zone', { zone: BUSINESS_TIME_ZONE })}
              </p>
            </>
          )
        }
      </QueryContent>
    </PageContainer>
  );
}
