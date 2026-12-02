import { BookOpen, ChevronDown, GraduationCap, RotateCw, Users } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { Alert, Button, LiveBadge, Skeleton, StatusBadge } from '@/components/ui';
import { SurahName } from '@/features/quran';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import { useTeacherGroups } from '../hooks/useTeachers';
import type { TeacherGroup } from '../types/teacher.types';

/**
 * One group as a card. The name is the card's link (stretched over the card,
 * so the whole card is one target and one tab stop).
 */
function GroupCard({ group, language }: { group: TeacherGroup; language: string }) {
  const { t } = useTranslation('teachers');
  const archived = group.status === 'ARCHIVED';
  const live = !archived && group.sessionState === 'OPEN';

  return (
    <li
      className={cn(
        'group/card relative flex min-w-0 flex-col gap-4 rounded-xl border bg-surface p-4 transition-colors focus-within:ring-2 focus-within:ring-ring hover:border-primary/40 motion-reduce:transition-none',
        live ? 'border-success/40' : 'border-border',
        archived && 'bg-muted/40',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <Link
          to={SCHOOL_AREA_ROUTES.group(group.id)}
          className="min-w-0 font-semibold break-words group-hover/card:text-primary after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none"
        >
          {group.name}
        </Link>
        {archived ? (
          <StatusBadge tone="neutral" label={t('status.ARCHIVED', { ns: 'groups' })} />
        ) : live ? (
          <LiveBadge label={t('sessionState.OPEN', { ns: 'groups' })} />
        ) : null}
      </div>
      <dl className="mt-auto grid gap-2 text-sm">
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
        {archived ? null : (
          <div>
            <dt className="sr-only">{t('groups.studentsLabel')}</dt>
            <dd className="flex items-center gap-2 font-medium tabular-nums">
              <GraduationCap aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              {t('groups.students', {
                count: group.studentsCount,
                formatted: formatNumber(group.studentsCount, language),
              })}
            </dd>
          </div>
        )}
      </dl>
    </li>
  );
}

const cardGridClassName = 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3';

/**
 * The groups this Teacher teaches in the ACTIVE school
 * (`GET /groups/teacher/{id}`): the active ones as cards, those in session
 * first, then the archived ones on demand. A Teacher is assigned to a group
 * from the group's page.
 */
export function TeacherGroupsSection({
  teacherId,
  language,
}: {
  teacherId: string;
  language: string;
}) {
  const { t } = useTranslation('teachers');
  const groups = useTeacherGroups(teacherId);
  const [showArchived, setShowArchived] = useState(false);
  const archivedListId = useId();

  // Sorted by name by the API; those in session now come first (stable sort).
  const active = (groups.data?.filter((group) => group.status === 'ACTIVE') ?? []).sort(
    (a, b) => Number(b.sessionState === 'OPEN') - Number(a.sessionState === 'OPEN'),
  );
  const archived = groups.data?.filter((group) => group.status === 'ARCHIVED') ?? [];

  return (
    <section
      aria-labelledby="teacher-groups"
      className="rounded-2xl border border-border bg-surface shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0 space-y-1">
          <h2 id="teacher-groups" className="font-semibold">
            {t('groups.title')}
          </h2>
          <p className="text-sm text-pretty text-muted-foreground">{t('groups.description')}</p>
        </div>
        <Link
          to={SCHOOL_AREA_ROUTES.GROUPS}
          className="inline-flex h-9 items-center rounded-md border border-input bg-surface px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {t('groups.allGroups')}
        </Link>
      </div>

      {groups.data ? (
        <div className="space-y-4 p-4 sm:p-5">
          {active.length === 0 ? (
            <EmptyState
              icon={Users}
              className="py-8"
              title={t('groups.emptyTitle')}
              description={t('groups.emptyDescription')}
            />
          ) : (
            <ul className={cardGridClassName}>
              {active.map((group) => (
                <GroupCard key={group.id} group={group} language={language} />
              ))}
            </ul>
          )}
          {archived.length > 0 ? (
            <div className="space-y-3">
              <button
                type="button"
                aria-expanded={showArchived}
                aria-controls={archivedListId}
                onClick={() => setShowArchived((value) => !value)}
                className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {t('groups.archived', {
                  count: archived.length,
                  formatted: formatNumber(archived.length, language),
                })}
                <ChevronDown
                  aria-hidden
                  className={cn(
                    'size-4 transition-transform motion-reduce:transition-none',
                    showArchived && 'rotate-180',
                  )}
                />
              </button>
              {showArchived ? (
                <ul id={archivedListId} className={cardGridClassName}>
                  {archived.map((group) => (
                    <GroupCard key={group.id} group={group} language={language} />
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : groups.isError ? (
        <div className="p-5">
          <Alert
            tone="danger"
            title={t('groups.error')}
            action={
              <Button
                variant="secondary"
                size="sm"
                loading={groups.isFetching}
                onClick={() => void groups.refetch()}
              >
                {groups.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                {t('actions.retry', { ns: 'common' })}
              </Button>
            }
          >
            {getErrorMessage(groups.error)}
          </Alert>
        </div>
      ) : (
        <div role="status" className={cn(cardGridClassName, 'p-4 sm:p-5')}>
          <span className="sr-only">{t('loading')}</span>
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      )}
    </section>
  );
}
