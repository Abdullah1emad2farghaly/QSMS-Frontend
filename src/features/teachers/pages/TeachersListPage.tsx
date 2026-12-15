import type { ColumnDef } from '@tanstack/react-table';
import { BookOpenText, Plus, RotateCw, SearchX } from 'lucide-react';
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
import { formatDate } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { useTeacherList } from '../hooks/useTeachers';
import { TEACHER_SORTS, type SchoolTeacher, type TeacherSort } from '../types/teacher.types';

const TEACHER_PAGE_SIZE = 20;

const linkButtonClassName =
  'inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';
const cellClass = (className: string): DataTableColumnMeta => ({ className });

/**
 * Teachers with an ACTIVE link to the active school (`GET /teachers/schools/{schoolId}`),
 * each with the groups they teach here (`groupsCount`, as returned). The API
 * searches by name or part of the phone (`search`, 0.86.0) and sorts by
 * registration date only; both live in the URL (`q`, `sort`).
 */
export default function TeachersListPage() {
  const { t, i18n } = useTranslation('teachers');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { page, sort, get, update } = useListSearchParams<TeacherSort>({
    sorts: TEACHER_SORTS,
    defaultSort: '-createdAt',
  });
  const search = (get('q') ?? '').trim().slice(0, MAX_SEARCH_LENGTH);
  const params = useMemo(
    () => ({ page, pageSize: TEACHER_PAGE_SIZE, sort, search }),
    [page, sort, search],
  );
  const setSearch = useCallback((next: string) => update({ extra: { q: next } }), [update]);
  const teachers = useTeacherList(params);
  const data = teachers.data;

  const lastPage = data?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!teachers.isPlaceholderData && lastPage > 0 && page > lastPage) update({ page: lastPage });
  }, [lastPage, page, teachers.isPlaceholderData, update]);

  const sortOptions = useMemo<ComboboxOption[]>(
    () => TEACHER_SORTS.map((value) => ({ value, label: t(`list.sort.${value}`) })),
    [t],
  );

  const columns = useMemo<ColumnDef<SchoolTeacher, unknown>[]>(
    () => [
      {
        id: 'teacher',
        header: t('list.columns.teacher'),
        cell: ({ row }) => (
          <div className="min-w-0">
            <Link
              to={SCHOOL_AREA_ROUTES.teacher(row.original.id)}
              className="font-medium break-words text-foreground hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {row.original.name}
            </Link>
            <bdi dir="ltr" className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
              {row.original.phone}
            </bdi>
          </div>
        ),
      },
      {
        id: 'groups',
        header: t('list.columns.groups'),
        meta: cellClass('whitespace-nowrap'),
        cell: ({ row }) =>
          row.original.groupsCount === 0 ? (
            <span className="text-muted-foreground">{t('list.noGroups')}</span>
          ) : (
            t('list.groups', {
              count: row.original.groupsCount,
              formatted: formatNumber(row.original.groupsCount, language),
            })
          ),
      },
      {
        id: 'createdAt',
        header: t('list.columns.createdAt'),
        meta: cellClass('whitespace-nowrap text-muted-foreground'),
        cell: ({ row }) => (
          <time dateTime={row.original.createdAt}>
            {formatDate(row.original.createdAt, language)}
          </time>
        ),
      },
    ],
    [t, language],
  );

  const registerLink = (
    <Link to={SCHOOL_AREA_ROUTES.TEACHER_NEW} className={linkButtonClassName}>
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
        actions={registerLink}
      />

      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_15rem] sm:items-start">
          <ListSearchField
            value={search}
            onSearch={setSearch}
            label={t('list.search.label')}
            hint={t('list.search.hint')}
            placeholder={t('list.search.placeholder')}
          />
          <FormField label={t('list.sortLabel')}>
            {(control) => (
              <Combobox
                {...control}
                value={sort}
                onChange={(value) =>
                  update({
                    sort: TEACHER_SORTS.find((candidate) => candidate === value) ?? '-createdAt',
                  })
                }
                options={sortOptions}
              />
            )}
          </FormField>
        </div>

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === undefined
            ? null
            : search === ''
              ? t('list.count', { count: total, formatted: formatNumber(total, language) })
              : t('list.matching', { count: total, formatted: formatNumber(total, language) })}
        </p>

        {teachers.isError && !data ? (
          <Alert
            tone="danger"
            title={t('list.error')}
            action={
              <Button
                variant="secondary"
                size="sm"
                loading={teachers.isFetching}
                onClick={() => void teachers.refetch()}
              >
                {teachers.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                {t('actions.retry', { ns: 'common' })}
              </Button>
            }
          >
            {getErrorMessage(teachers.error)}
          </Alert>
        ) : (
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            getRowId={(teacher) => teacher.id}
            getRowHref={(teacher) => SCHOOL_AREA_ROUTES.teacher(teacher.id)}
            caption={t('list.caption')}
            loading={teachers.isPending}
            className={teachers.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
            empty={
              search !== '' ? (
                <EmptyState
                  icon={SearchX}
                  title={t('list.search.noMatchTitle')}
                  description={t('list.search.noMatchDescription', { search })}
                  action={
                    <Button variant="secondary" size="sm" onClick={() => setSearch('')}>
                      {t('actions.clearSearch', { ns: 'common' })}
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={BookOpenText}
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
            disabled={teachers.isFetching}
            onPageChange={(next) => update({ page: next })}
          />
        ) : null}
      </div>
    </PageContainer>
  );
}
