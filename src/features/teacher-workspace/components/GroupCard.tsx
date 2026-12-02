import { BookOpen, CalendarClock, GraduationCap, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { LiveBadge } from '@/components/ui';
import type { GroupWithSessionState } from '@/features/groups';
import { SurahName } from '@/features/quran';
import { cn } from '@/lib/utils/cn';
import { formatWallClock } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { TEACHER_AREA_ROUTES } from '../constants/routes';
import type { OwnScheduleItem } from '../types/teacher-workspace.types';
import { slotsOfGroup } from '../utils/teaching-day';

/**
 * One of the Teacher's groups as the API describes it: students now, learning
 * mode, starting surah, whether a session is open, and its weekly times from
 * the schedule. The whole card opens the group; the name is the real link.
 */
export function GroupCard({
  group,
  schedule,
  language,
}: {
  group: GroupWithSessionState;
  /** The weekly schedule, when loaded (the card names the group's times). */
  schedule: readonly OwnScheduleItem[] | undefined;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const live = group.sessionState === 'OPEN';
  const slots = schedule ? slotsOfGroup(group.id, schedule) : null;

  return (
    <li
      className={cn(
        'group/card relative flex min-w-0 flex-col gap-3 rounded-xl border bg-surface p-4 transition-colors hover:border-primary/40 hover:bg-primary-soft/30',
        live ? 'border-primary/40 ring-1 ring-primary/20' : 'border-border',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 font-semibold break-words">
          <Link
            to={TEACHER_AREA_ROUTES.group(group.id)}
            className="group-hover/card:text-primary after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {group.name}
          </Link>
        </h3>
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
