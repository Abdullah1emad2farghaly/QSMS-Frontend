import { CalendarCheck, Info } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState, QueryContent } from '@/components/feedback';
import { DateTile, PageContainer, PageHeader } from '@/components/shared';
import {
  Badge,
  Combobox,
  FormField,
  Pagination,
  Skeleton,
  type ComboboxOption,
} from '@/components/ui';
import { EXAM_SORTS, ExamStatusBadge, useExamWhen, type ExamSort } from '@/features/exams';
import type { StudentWithGroup } from '@/features/students';
import { useListSearchParams } from '@/hooks/useListSearchParams';
import { formatNumber } from '@/lib/utils/format-number';

import { useMyChildren } from '../hooks/useParentDashboard';
import { useExamSchedule } from '../hooks/useExams';
import type { ExamSchedule } from '../types/parent-portal.types';

function ScheduleSkeleton() {
  const { t } = useTranslation('parentPortal');
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{t('dashboard.loading')}</span>
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-20 rounded-2xl" />
    </div>
  );
}

/**
 * One scheduled exam: its day and time (Africa/Cairo), which of the caller's
 * children (not archived) are at its school (the Parent receives no school names), whether
 * it is for the whole school or specific groups, and its status.
 */
function ScheduleRow({
  exam,
  myChildren,
}: {
  exam: ExamSchedule;
  /** The caller's children, once loaded (`GET /students/mine`). */
  myChildren: readonly StudentWithGroup[] | undefined;
}) {
  const { t } = useTranslation('parentPortal');
  const when = useExamWhen(exam.startAt, exam.endAt);
  // An archived child is no longer at the school.
  const atSchool =
    myChildren?.filter(
      (child) => child.schoolId === exam.schoolId && child.status !== 'ARCHIVED',
    ) ?? [];

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <DateTile date={when.startDay} language={when.language} label={when.day} />
        <div className="min-w-0 space-y-0.5">
          <p className="font-medium">{t('details.title', { ns: 'exams', date: when.dayMedium })}</p>
          <p className="text-xs text-muted-foreground tabular-nums">{when.span}</p>
          {atSchool.length > 0 ? (
            <p className="text-xs break-words text-muted-foreground">
              {t('exams.schoolOf', {
                names: atSchool
                  .map((child) => child.fullName)
                  .join(t('targets.separator', { ns: 'exams' })),
              })}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="neutral">
          {exam.wholeSchool
            ? t('targets.wholeSchool', { ns: 'exams' })
            : t('targets.someGroups', { ns: 'exams' })}
        </Badge>
        <ExamStatusBadge status={exam.status} />
        {exam.status === 'COMPLETED' || exam.status === 'ENDED' ? (
          <Badge tone={exam.resultsApproved ? 'success' : 'neutral'}>
            {t(exam.resultsApproved ? 'exams.resultsOut' : 'exams.resultsPending')}
          </Badge>
        ) : null}
      </div>
    </li>
  );
}

/**
 * The exams scheduled at the schools where the Parent has children
 * (`GET /exams/schedule`), one page at a time as the API returns them, latest
 * start first by default. A Parent is told when, where (as the school of which
 * children) and the status only: an exam for specific groups does not say
 * which, so it may not concern a given child. Results are on each child's page.
 */
export default function ParentExamsPage() {
  const { t, i18n } = useTranslation('parentPortal');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { page, sort, update } = useListSearchParams<ExamSort>({
    sorts: EXAM_SORTS,
    defaultSort: '-startAt',
  });
  const schedule = useExamSchedule(page, sort);
  const myChildren = useMyChildren();
  const total = schedule.data?.meta.total;

  const sortOptions = useMemo<ComboboxOption[]>(
    () => EXAM_SORTS.map((value) => ({ value, label: t(`list.sort.${value}`, { ns: 'exams' }) })),
    [t],
  );

  return (
    <PageContainer>
      <PageHeader title={t('exams.title')} description={t('exams.description')} />

      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {total === undefined
              ? null
              : t('exams.count', { count: total, formatted: formatNumber(total, language) })}
          </p>
          <div className="w-full sm:max-w-60">
            <FormField label={t('history.sortLabel', { ns: 'academics' })}>
              {(control) => (
                <Combobox
                  {...control}
                  value={sort}
                  onChange={(value) =>
                    update({
                      sort: EXAM_SORTS.find((candidate) => candidate === value) ?? '-startAt',
                    })
                  }
                  options={sortOptions}
                />
              )}
            </FormField>
          </div>
        </div>

        <QueryContent
          query={schedule}
          errorTitle={t('exams.errorTitle')}
          skeleton={<ScheduleSkeleton />}
        >
          {(data) =>
            data.items.length === 0 ? (
              <div className="rounded-2xl border border-border bg-surface shadow-card">
                <EmptyState
                  icon={CalendarCheck}
                  title={t('exams.emptyTitle')}
                  description={t('exams.emptyDescription')}
                />
              </div>
            ) : (
              <div className="space-y-4">
                <ul
                  aria-label={t('exams.title')}
                  className={
                    schedule.isPlaceholderData
                      ? 'space-y-3 opacity-60 transition-opacity motion-reduce:transition-none'
                      : 'space-y-3'
                  }
                >
                  {data.items.map((exam) => (
                    <ScheduleRow key={exam.id} exam={exam} myChildren={myChildren.data} />
                  ))}
                </ul>
                <Pagination
                  page={page}
                  totalPages={data.meta.totalPages}
                  total={data.meta.total}
                  disabled={schedule.isFetching}
                  onPageChange={(next) => update({ page: next })}
                />
              </div>
            )
          }
        </QueryContent>

        <p className="flex gap-2 text-xs text-pretty text-muted-foreground">
          <Info aria-hidden className="mt-px size-3.5 shrink-0" />
          {t('exams.note')}
        </p>
      </div>
    </PageContainer>
  );
}
