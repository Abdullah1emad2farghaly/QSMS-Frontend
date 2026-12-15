import type { ColumnDef } from '@tanstack/react-table';
import { FileUp, GraduationCap, Plus, RotateCw, SearchX, X } from 'lucide-react';
import { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { ListSearchField, MAX_SEARCH_LENGTH, PageContainer, PageHeader } from '@/components/shared';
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
import { formatCalendarDate } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { StudentStatusBadge } from '../components/StudentStatusBadge';
import { useStudentList } from '../hooks/useStudents';
import {
  STUDENT_SORTS,
  STUDENT_STATUSES,
  type StudentListParams,
  type StudentSort,
  type StudentStatus,
  type StudentWithGroup,
} from '../types/student.types';

const STUDENT_PAGE_SIZE = 20;

const linkButtonClassName =
  'inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';
const cellClass = (className: string): DataTableColumnMeta => ({ className });
const isStatus = (value: string): value is StudentStatus =>
  (STUDENT_STATUSES as readonly string[]).includes(value);

/**
 * Students of the active school in every status (`GET /students/schools/{schoolId}`),
 * searched by name (`search`, 0.86.0), filtered by status and sorted on the
 * server; all three live in the URL (`q`, `status`, `sort`).
 */
export default function StudentsListPage() {
  const { t, i18n } = useTranslation('students');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { page, sort, get, update } = useListSearchParams<StudentSort>({
    sorts: STUDENT_SORTS,
    defaultSort: '-createdAt',
  });
  const statusParam = get('status') ?? '';
  const search = (get('q') ?? '').trim().slice(0, MAX_SEARCH_LENGTH);
  const params = useMemo<StudentListParams>(
    () => ({
      page,
      pageSize: STUDENT_PAGE_SIZE,
      sort,
      statuses: STUDENT_STATUSES.filter((status) =>
        statusParam.split(',').filter(isStatus).includes(status),
      ),
      search,
    }),
    [page, sort, statusParam, search],
  );
  const filtered = params.statuses.length > 0 || search !== '';
  const students = useStudentList(params);
  const data = students.data;

  const lastPage = data?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!students.isPlaceholderData && lastPage > 0 && page > lastPage) update({ page: lastPage });
  }, [lastPage, page, students.isPlaceholderData, update]);

  const statusOptions = useMemo<ComboboxOption[]>(
    () => STUDENT_STATUSES.map((status) => ({ value: status, label: t(`status.${status}`) })),
    [t],
  );
  const sortOptions = useMemo<ComboboxOption[]>(
    () => STUDENT_SORTS.map((value) => ({ value, label: t(`list.sort.${value}`) })),
    [t],
  );
  const setStatuses = (statuses: readonly string[]) =>
    update({
      extra: { status: STUDENT_STATUSES.filter((status) => statuses.includes(status)).join(',') },
    });
  const setSearch = useCallback((next: string) => update({ extra: { q: next } }), [update]);
  const clearFilters = () => update({ extra: { status: null, q: null } });

  const columns = useMemo<ColumnDef<StudentWithGroup, unknown>[]>(
    () => [
      {
        id: 'student',
        header: t('list.columns.student'),
        cell: ({ row }) => (
          <div className="min-w-0">
            <Link
              to={SCHOOL_AREA_ROUTES.student(row.original.id)}
              className="font-medium break-words text-foreground hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {row.original.fullName}
            </Link>
            <bdi dir="ltr" className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
              {row.original.nationalId}
            </bdi>
          </div>
        ),
      },
      {
        id: 'status',
        header: t('list.columns.status'),
        cell: ({ row }) => <StudentStatusBadge status={row.original.status} />,
      },
      {
        id: 'group',
        header: t('list.columns.group'),
        cell: ({ row }) =>
          row.original.groupId === null ? (
            <span className="text-muted-foreground">{t('group.none')}</span>
          ) : (
            <Link
              to={SCHOOL_AREA_ROUTES.group(row.original.groupId)}
              className="break-words hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {row.original.groupName ?? t('group.unnamed')}
            </Link>
          ),
      },
      {
        id: 'joinDate',
        header: t('list.columns.joinDate'),
        meta: cellClass('whitespace-nowrap text-muted-foreground'),
        cell: ({ row }) => (
          <time dateTime={row.original.joinDate}>
            {formatCalendarDate(row.original.joinDate, language, 'medium')}
          </time>
        ),
      },
      {
        id: 'locality',
        header: t('list.columns.locality'),
        cell: ({ row }) =>
          row.original.address.villageName ?? (
            <span className="text-muted-foreground">{t('list.noLocality')}</span>
          ),
      },
    ],
    [t, language],
  );

  const registerLink = (
    <Link to={SCHOOL_AREA_ROUTES.STUDENT_NEW} className={linkButtonClassName}>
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
        actions={
          <>
            <Link
              to={SCHOOL_AREA_ROUTES.IMPORT}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <FileUp aria-hidden className="size-4" />
              {t('list.import')}
            </Link>
            {registerLink}
          </>
        }
      />

      <div className="space-y-5">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(16rem,1.4fr)_1fr_1fr]">
            <ListSearchField
              value={search}
              onSearch={setSearch}
              label={t('list.filters.search')}
              placeholder={t('list.filters.searchPlaceholder')}
              className="sm:col-span-2 lg:col-span-1"
            />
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
                      sort: STUDENT_SORTS.find((candidate) => candidate === value) ?? '-createdAt',
                    })
                  }
                  options={sortOptions}
                />
              )}
            </FormField>
          </div>
          {filtered ? (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X aria-hidden className="size-3.5" />
              {t('list.filters.clear')}
            </Button>
          ) : null}
        </div>

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === undefined
            ? null
            : filtered
              ? t('list.matching', { count: total, formatted: formatNumber(total, language) })
              : t('list.count', { count: total, formatted: formatNumber(total, language) })}
        </p>

        {students.isError && !data ? (
          <Alert
            tone="danger"
            title={t('list.error')}
            action={
              <Button
                variant="secondary"
                size="sm"
                loading={students.isFetching}
                onClick={() => void students.refetch()}
              >
                {students.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                {t('actions.retry', { ns: 'common' })}
              </Button>
            }
          >
            {getErrorMessage(students.error)}
          </Alert>
        ) : (
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            getRowId={(student) => student.id}
            getRowHref={(student) => SCHOOL_AREA_ROUTES.student(student.id)}
            caption={t('list.caption')}
            loading={students.isPending}
            className={students.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
            empty={
              filtered ? (
                <EmptyState
                  icon={SearchX}
                  title={t('list.noMatchTitle')}
                  description={
                    search === ''
                      ? t('list.noMatchDescription')
                      : t('list.noMatchSearch', { search })
                  }
                  action={
                    <Button variant="secondary" size="sm" onClick={clearFilters}>
                      {t('list.filters.clear')}
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={GraduationCap}
                  title={t('list.emptyTitle')}
                  description={t('list.emptyDescription')}
                  action={registerLink}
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
            disabled={students.isFetching}
            onPageChange={(next) => update({ page: next })}
          />
        ) : null}
      </div>
    </PageContainer>
  );
}
