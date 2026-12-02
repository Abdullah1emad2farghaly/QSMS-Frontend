import { BookOpen, CalendarClock, GraduationCap, Users, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { LiveBadge, Skeleton } from '@/components/ui';
import type { GroupWithSessionState } from '@/features/groups';
import { SurahName } from '@/features/quran';
import { cn } from '@/lib/utils/cn';
import { formatWallClock } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import type { OwnScheduleItem } from '../types/teacher-workspace.types';
import { slotsOfGroup } from '../utils/teaching-day';
import { QueryContent, type SectionQuery } from './QueryContent';

function GroupsSkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <span className="sr-only">{t('dashboard.loading')}</span>
      {[0, 1, 2].map((card) => (
        <div key={card} className="space-y-3 rounded-xl border border-border p-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

function GroupCard({
  group,
  schedule,
  language,
}: {
  group: GroupWithSessionState;
  schedule: readonly OwnScheduleItem[] | undefined;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const live = group.sessionState === 'OPEN';
  const slots = schedule ? slotsOfGroup(group.id, schedule) : null;

  return (
    <li
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-xl border bg-surface p-4',
        live ? 'border-primary/40 ring-1 ring-primary/20' : 'border-border',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 font-semibold break-words">{group.name}</h3>
        {live ? <LiveBadge label={t('sessionState.OPEN', { ns: 'groups' })} /> : null}
      </div>
      <dl className="grid gap-2 text-sm">
        <div>
          <dt className="sr-only">{t('dashboard.groups.studentsLabel')}</dt>
          <dd className="flex items-center gap-2 font-medium tabular-nums">
            <GraduationCap aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            {t('dashboard.groups.students', {
              count: group.studentsCount,
              formatted: formatNumber(group.studentsCount, language),
            })}
          </dd>
        </div>
        <div>
          <dt className="sr-only">{t('fields.learningMode', { ns: 'groups' })}</dt>
          <dd className="flex items-center gap-2 text-muted-foreground">
            <Users aria-hidden className="size-4 shrink-0" />
            {t(`learningMode.${group.learningMode}.label`, { ns: 'groups' })}
          </dd>
        </div>
        <div>
          <dt className="sr-only">{t('fields.startingSurah', { ns: 'groups' })}</dt>
          <dd className="flex min-w-0 items-center gap-2 text-muted-foreground">
            <BookOpen aria-hidden className="size-4 shrink-0" />
            <span className="min-w-0 truncate">
              <SurahName number={group.startingSurah} />
            </span>
          </dd>
        </div>
        {slots ? (
          <div>
            <dt className="sr-only">{t('dashboard.groups.scheduleLabel')}</dt>
            <dd className="flex items-start gap-2 text-muted-foreground">
              <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0" />
              {slots.length === 0 ? (
                <span>{t('dashboard.groups.notScheduled')}</span>
              ) : (
                <span className="min-w-0">
                  {slots
                    .map((slot) =>
                      t('dashboard.groups.slot', {
                        day: t(`days.${slot.dayOfWeek}`, { ns: 'groups' }),
                        time: formatWallClock(slot.startTime, language),
                      }),
                    )
                    .join(' · ')}
                </span>
              )}
            </dd>
          </div>
        ) : null}
      </dl>
    </li>
  );
}

/**
 * The ACTIVE groups the Teacher teaches at the active school
 * (`GET /groups/mine`), with what the API says about each: students now,
 * learning mode, starting surah, whether a session is open, and its weekly
 * times from the schedule. Read-only: the group pages come in a later phase.
 */
export function MyGroupsSection({
  query,
  schedule,
  language,
}: {
  query: SectionQuery<GroupWithSessionState[]>;
  /** The weekly schedule, when loaded (each card names its times). */
  schedule: readonly OwnScheduleItem[] | undefined;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');

  return (
    <section
      aria-labelledby="teacher-groups"
      className="mt-6 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="mb-5">
        <h2 id="teacher-groups" className="text-lg font-semibold">
          {t('dashboard.groups.heading')}
        </h2>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">
          {t('dashboard.groups.description')}
        </p>
      </div>

      <QueryContent
        query={query}
        errorTitle={t('dashboard.groups.errorTitle')}
        skeleton={<GroupsSkeleton />}
      >
        {(groups) =>
          groups.length === 0 ? (
            <EmptyState
              icon={UsersRound}
              title={t('dashboard.groups.emptyTitle')}
              description={t('dashboard.groups.emptyDescription')}
              className="py-10"
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {groups.map((group) => (
                <GroupCard key={group.id} group={group} schedule={schedule} language={language} />
              ))}
            </ul>
          )
        }
      </QueryContent>
    </section>
  );
}
