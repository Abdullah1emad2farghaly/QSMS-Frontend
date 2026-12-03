import { CalendarClock, Info, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { EmptyState, QueryContent } from '@/components/feedback';
import { DetailSection } from '@/components/shared';
import { Alert, Skeleton } from '@/components/ui';
import { DAYS_OF_WEEK, type ScheduleSlot } from '@/features/groups';
import { hasErrorCode } from '@/lib/axios';
import { formatWallClock } from '@/lib/utils/format-date';

import { useChildGroup, useChildGroupSlots } from '../hooks/useChild';

/**
 * The group or its schedule refused to this Parent: the API serves them only
 * for an ACTIVE group that holds one of their children NOW (`403
 * ACCESS_DENIED`, also for a group that no longer exists, or `404
 * GROUP_NOT_FOUND`). Said in words, not as a failure.
 */
function isRefused(error: unknown): boolean {
  return hasErrorCode(error, 'ACCESS_DENIED', 'GROUP_NOT_FOUND');
}

function RowsSkeleton({ rows }: { rows: number }) {
  const { t } = useTranslation('parentPortal');
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{t('dashboard.loading')}</span>
      {Array.from({ length: rows }, (_, row) => (
        <Skeleton key={row} className="h-5 w-full" />
      ))}
    </div>
  );
}

/** The week, Saturday first: each day with its slots (the school's wall-clock times) or none. */
function WeekList({ slots, language }: { slots: readonly ScheduleSlot[]; language: string }) {
  const { t } = useTranslation('parentPortal');
  return (
    <ol
      aria-label={t('schedule.weekLabel', { ns: 'groups' })}
      className="divide-y divide-border overflow-hidden rounded-xl border border-border"
    >
      {DAYS_OF_WEEK.map((day) => {
        const daySlots = slots
          .filter((slot) => slot.dayOfWeek === day)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        return (
          <li
            key={day}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3"
          >
            <span className="font-medium">{t(`days.${day}`, { ns: 'groups' })}</span>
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
}

/**
 * The child's current group (`GET /groups/{id}`: its name and its Teacher's
 * name, all a Parent receives) and its weekly schedule
 * (`GET /group-schedules/{id}/slots`). A child in no group reads nothing.
 */
export function ChildGroupSection({
  groupId,
  groupName,
  language,
}: {
  /** The child's current group, from the student read (`null` when in none). */
  groupId: string | null;
  groupName: string | null;
  language: string;
}) {
  const { t } = useTranslation('parentPortal');
  const group = useChildGroup(groupId);
  const slots = useChildGroupSlots(groupId);

  if (groupId === null) {
    return (
      <DetailSection headingId="child-group" title={t('child.group.heading')}>
        <EmptyState
          icon={Users}
          title={t('child.group.noneTitle')}
          description={t('child.group.noneDescription')}
          className="py-10"
        />
      </DetailSection>
    );
  }

  const groupRefused = group.data === undefined && group.isError && isRefused(group.error);
  const slotsRefused = slots.data === undefined && slots.isError && isRefused(slots.error);

  return (
    <div className="grid gap-6">
      <DetailSection headingId="child-group" title={t('child.group.heading')}>
        {groupRefused ? (
          <div className="p-5">
            <Alert tone="info">{t('child.group.refused')}</Alert>
          </div>
        ) : (
          <div className="p-5">
            <QueryContent
              query={group}
              errorTitle={t('child.group.errorTitle')}
              skeleton={<RowsSkeleton rows={2} />}
            >
              {(data) => (
                <dl className="grid gap-3 text-sm sm:grid-cols-[11rem_1fr] sm:gap-x-6">
                  <dt className="text-muted-foreground">{t('child.group.name')}</dt>
                  <dd className="min-w-0 font-medium break-words">{data.name || groupName}</dd>
                  <dt className="text-muted-foreground">{t('child.group.teacher')}</dt>
                  <dd className="min-w-0 font-medium break-words">
                    {data.teacherName ?? (
                      <span className="font-normal text-muted-foreground">
                        {t('child.group.noTeacher')}
                      </span>
                    )}
                  </dd>
                </dl>
              )}
            </QueryContent>
          </div>
        )}
      </DetailSection>

      <DetailSection
        headingId="child-schedule"
        title={t('child.schedule.heading')}
        description={t('child.schedule.description')}
      >
        {slotsRefused ? (
          <div className="p-5">
            <Alert tone="info">{t('child.group.refused')}</Alert>
          </div>
        ) : (
          <div className="p-5">
            <QueryContent
              query={slots}
              errorTitle={t('schedule.error', { ns: 'groups' })}
              skeleton={<RowsSkeleton rows={7} />}
            >
              {(items) => {
                const active = items.filter(
                  (slot) => slot.status === 'ACTIVE' && slot.groupId === groupId,
                );
                return active.length === 0 ? (
                  <EmptyState
                    icon={CalendarClock}
                    title={t('child.schedule.empty')}
                    className="py-10"
                  />
                ) : (
                  <>
                    <WeekList slots={active} language={language} />
                    <p className="mt-3 flex gap-2 text-xs text-pretty text-muted-foreground">
                      <Info aria-hidden className="mt-px size-3.5 shrink-0" />
                      {t('child.schedule.note')}
                    </p>
                  </>
                );
              }}
            </QueryContent>
          </div>
        )}
      </DetailSection>
    </div>
  );
}
