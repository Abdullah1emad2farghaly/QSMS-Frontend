import type { ColumnDef } from '@tanstack/react-table';
import { ClipboardCheck, Plus, RotateCw, SearchX, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { DateTile, PageContainer, PageHeader } from '@/components/shared';
import {
  Alert,
  Button,
  Combobox,
  DataTable,
  FormField,
  Pagination,
  type ComboboxOption,
  type DataTableColumnMeta,
} from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { useListSearchParams } from '@/hooks/useListSearchParams';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';

import { ExamStatusBadge } from '../components/ExamStatusBadge';
import { ExamTargets } from '../components/ExamTargets';
import { useExamList } from '../hooks/useExams';
import { useExamWhen } from '../hooks/useExamWhen';
import {
  EXAM_SORTS,
  EXAM_STATUSES,
  type Exam,
  type ExamListParams,
  type ExamSort,
  type ExamStatus,
} from '../types/exam.types';
import { formatScore } from '../utils/exam-display';

const EXAM_PAGE_SIZE = 20;
const linkButtonClassName =
  'inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';
const cellClass = (className: string): DataTableColumnMeta => ({ className });
const isStatus = (value: string): value is ExamStatus =>
  (EXAM_STATUSES as readonly string[]).includes(value);

/** The exam's day and time window, with a date tile; the day links to the exam. */
function WhenCell({ exam }: { exam: Exam }) {
  const when = useExamWhen(exam.startAt, exam.endAt);
  return (
    <div className="flex min-w-0 items-center gap-3">
      <DateTile date={when.startDay} language={when.language} label={when.day} />
      <div className="min-w-0">
        <Link
          to={SCHOOL_AREA_ROUTES.exam(exam.id)}
          className="font-medium break-words text-foreground hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {when.dayMedium}
        </Link>
        <p className="text-xs text-muted-foreground tabular-nums">{when.span}</p>
      </div>
    </div>
  );
}

/**
 * Exams of the active school (`GET /exams/schools/{schoolId}`, drafts
 * included), filtered by status and sorted by start through the API; both in
 * the URL. Statuses are shown as returned and refreshed every minute (the API
 * starts and completes exams at their times).
 */
export default function ExamsListPage() {
  const { t, i18n } = useTranslation('exams');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { page, sort, get, update } = useListSearchParams<ExamSort>({
    sorts: EXAM_SORTS,
    defaultSort: '-startAt',
  });
  const statusParam = get('status') ?? '';
  const params = useMemo<ExamListParams>(
    () => ({
      page,
      pageSize: EXAM_PAGE_SIZE,
      sort,
      statuses: EXAM_STATUSES.filter((status) =>
        statusParam.split(',').filter(isStatus).includes(status),
      ),
    }),
    [page, sort, statusParam],
  );
  const filtered = params.statuses.length > 0;
  const exams = useExamList(params);
  const data = exams.data;

  const lastPage = data?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!exams.isPlaceholderData && lastPage > 0 && page > lastPage) update({ page: lastPage });
  }, [lastPage, page, exams.isPlaceholderData, update]);

  const statusOptions = useMemo<ComboboxOption[]>(
    () => EXAM_STATUSES.map((status) => ({ value: status, label: t(`status.${status}`) })),
    [t],
  );
  const sortOptions = useMemo<ComboboxOption[]>(
    () => EXAM_SORTS.map((value) => ({ value, label: t(`list.sort.${value}`) })),
    [t],
  );
  const setStatuses = (statuses: readonly string[]) =>
    update({
      extra: { status: EXAM_STATUSES.filter((status) => statuses.includes(status)).join(',') },
    });

  const columns = useMemo<ColumnDef<Exam, unknown>[]>(
    () => [
      {
        id: 'when',
        header: t('list.columns.when'),
        cell: ({ row }) => <WhenCell exam={row.original} />,
      },
      {
        id: 'status',
        header: t('list.columns.status'),
        cell: ({ row }) => <ExamStatusBadge status={row.original.status} />,
      },
      {
        id: 'targets',
        header: t('list.columns.targets'),
        cell: ({ row }) => <ExamTargets exam={row.original} compact />,
      },
      {
        id: 'questions',
        header: t('list.columns.questions'),
        meta: cellClass('whitespace-nowrap'),
        cell: ({ row }) => (
          <div>
            <p className="tabular-nums">
              {t('list.questions', {
                count: row.original.questionCount,
                formatted: formatNumber(row.original.questionCount, language),
                max: formatScore(row.original.maxScore, language),
              })}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {t('list.maxTotal', { total: formatScore(row.original.maxTotal, language) })}
            </p>
          </div>
        ),
      },
      {
        id: 'examiners',
        header: t('list.columns.examiners'),
        meta: cellClass('whitespace-nowrap'),
        cell: ({ row }) =>
          row.original.examiners.length === 0 ? (
            <span className="text-muted-foreground">{t('list.noExaminers')}</span>
          ) : (
            t('list.examiners', {
              count: row.original.examiners.length,
              formatted: formatNumber(row.original.examiners.length, language),
            })
          ),
      },
    ],
    [t, language],
  );

  const createLink = (
    <Link to={SCHOOL_AREA_ROUTES.EXAM_NEW} className={linkButtonClassName}>
      <Plus aria-hidden className="size-4" />
      {t('list.add')}
    </Link>
  );
  const total = data?.meta.total;

  return (
    <PageContainer>
      <PageHeader
        title={t('list.title')}
        description={t('list.description')}
        actions={createLink}
      />

      <div className="space-y-5">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
            <FormField label={t('list.filters.status')}>
              {(control) => (
                <Combobox
                  {...control}
                  multiple
                  clearable
                  value={params.statuses}
                  onChange={setStatuses}
                  options={statusOptions}
                  placeholder={t('list.filters.anyStatus')}
                />
              )}
            </FormField>
            <FormField label={t('list.filters.sort')}>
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
          {filtered ? (
            <Button variant="ghost" size="sm" onClick={() => setStatuses([])}>
              <X aria-hidden className="size-3.5" />
              {t('list.filters.clear')}
            </Button>
          ) : null}
        </div>

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === undefined
            ? null
            : t(filtered ? 'list.matching' : 'list.count', {
                count: total,
                formatted: formatNumber(total, language),
              })}
        </p>

        {exams.isError && !data ? (
          <Alert
            tone="danger"
            title={t('list.error')}
            action={
              <Button
                variant="secondary"
                size="sm"
                loading={exams.isFetching}
                onClick={() => void exams.refetch()}
              >
                {exams.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                {t('actions.retry', { ns: 'common' })}
              </Button>
            }
          >
            {getErrorMessage(exams.error)}
          </Alert>
        ) : (
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            getRowId={(exam) => exam.id}
            getRowHref={(exam) => SCHOOL_AREA_ROUTES.exam(exam.id)}
            caption={t('list.caption')}
            loading={exams.isPending}
            className={exams.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
            empty={
              filtered ? (
                <EmptyState
                  icon={SearchX}
                  title={t('list.noMatchTitle')}
                  description={t('list.noMatchDescription')}
                  action={
                    <Button variant="secondary" size="sm" onClick={() => setStatuses([])}>
                      {t('list.filters.clear')}
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={ClipboardCheck}
                  title={t('list.emptyTitle')}
                  description={t('list.emptyDescription')}
                  action={createLink}
                />
              )
            }
          />
        )}

        {data ? (
          <Pagination
            page={page}
            totalPages={data.meta.totalPages}
            total={data.meta.total}
            disabled={exams.isFetching}
            onPageChange={(next) => update({ page: next })}
          />
        ) : null}
      </div>
    </PageContainer>
  );
}
