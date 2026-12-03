import { CalendarClock, GraduationCap, UsersRound, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import type { SectionQuery } from '@/components/feedback';
import { Skeleton } from '@/components/ui';
import type { GroupWithSessionState } from '@/features/groups';
import { formatNumber } from '@/lib/utils/format-number';

import type { OwnScheduleItem } from '../types/teacher-workspace.types';

type FigureId = 'groups' | 'students' | 'weekly';

interface Figure {
  id: FigureId;
  icon: LucideIcon;
  /** `undefined` while loading; `null` when its source failed (never shown as 0). */
  value: number | null | undefined;
}

function valueOf<TData>(query: SectionQuery<TData>, compute: (data: TData) => number) {
  if (query.data !== undefined) return compute(query.data);
  return query.isError ? null : undefined;
}

/**
 * Three counts, each computed from a COMPLETE answer already kept to the
 * active school: the groups (every page of `GET /groups/mine`), the students
 * currently in them (their `studentsCount`; a student is in one group at a
 * time, so nothing is counted twice) and the weekly slots
 * (`GET /group-schedules/mine`). A failed source reads "Not available".
 */
export function TeachingAtAGlance({
  groups,
  schedule,
  language,
}: {
  groups: SectionQuery<GroupWithSessionState[]>;
  schedule: SectionQuery<OwnScheduleItem[]>;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');

  const figures: Figure[] = [
    { id: 'groups', icon: UsersRound, value: valueOf(groups, (items) => items.length) },
    {
      id: 'students',
      icon: GraduationCap,
      value: valueOf(groups, (items) => items.reduce((sum, group) => sum + group.studentsCount, 0)),
    },
    { id: 'weekly', icon: CalendarClock, value: valueOf(schedule, (items) => items.length) },
  ];

  return (
    <section aria-labelledby="teacher-glance" className="mb-6">
      <h2 id="teacher-glance" className="sr-only">
        {t('dashboard.glance.heading')}
      </h2>
      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border shadow-card sm:grid-cols-3">
        {figures.map(({ id, icon: Icon, value }) => (
          <div key={id} className="flex min-w-0 gap-4 bg-surface px-5 py-5">
            <span
              aria-hidden
              className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"
            >
              <Icon className="size-5" />
            </span>
            <div className="min-w-0">
              <dt className="text-sm text-muted-foreground">{t(`dashboard.glance.${id}.label`)}</dt>
              <dd className="mt-1 text-3xl leading-tight font-semibold tracking-tight tabular-nums">
                {value === undefined ? (
                  <Skeleton className="h-8 w-14" />
                ) : value === null ? (
                  <span className="text-base font-medium text-muted-foreground">
                    {t('dashboard.glance.notAvailable')}
                  </span>
                ) : (
                  formatNumber(value, language)
                )}
              </dd>
              <dd className="mt-1 text-xs text-pretty text-muted-foreground">
                {t(`dashboard.glance.${id}.hint`)}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}
