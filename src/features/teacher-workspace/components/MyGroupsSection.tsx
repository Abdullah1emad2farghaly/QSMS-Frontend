import { ArrowRight, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { Skeleton } from '@/components/ui';
import type { GroupWithSessionState } from '@/features/groups';

import { TEACHER_AREA_ROUTES } from '../constants/routes';
import type { OwnScheduleItem } from '../types/teacher-workspace.types';
import { GroupCard } from './GroupCard';
import { QueryContent, type SectionQuery } from './QueryContent';

export function GroupsSkeleton() {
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

/** The groups as cards, or what it means when there are none. */
export function GroupCards({
  groups,
  schedule,
  language,
}: {
  groups: readonly GroupWithSessionState[];
  schedule: readonly OwnScheduleItem[] | undefined;
  language: string;
}) {
  const { t } = useTranslation('teacherWorkspace');
  if (groups.length === 0) {
    return (
      <EmptyState
        icon={UsersRound}
        title={t('dashboard.groups.emptyTitle')}
        description={t('dashboard.groups.emptyDescription')}
        className="py-10"
      />
    );
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {groups.map((group) => (
        <GroupCard key={group.id} group={group} schedule={schedule} language={language} />
      ))}
    </ul>
  );
}

/**
 * The ACTIVE groups the Teacher teaches at the active school
 * (`GET /groups/mine`), each card opening the group.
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
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="teacher-groups" className="text-lg font-semibold">
            {t('dashboard.groups.heading')}
          </h2>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            {t('dashboard.groups.description')}
          </p>
        </div>
        <Link
          to={TEACHER_AREA_ROUTES.GROUPS}
          className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {t('dashboard.groups.viewAll')}
          <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      </div>

      <QueryContent
        query={query}
        errorTitle={t('dashboard.groups.errorTitle')}
        skeleton={<GroupsSkeleton />}
      >
        {(groups) => <GroupCards groups={groups} schedule={schedule} language={language} />}
      </QueryContent>
    </section>
  );
}
