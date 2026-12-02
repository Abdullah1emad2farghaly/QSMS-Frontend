import type { ColumnDef } from '@tanstack/react-table';
import { BookOpenText, Plus, RotateCw } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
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
 * pages and sorts by registration date only, so that is all the list offers.
 */
export default function TeachersListPage() {
  const { t, i18n } = useTranslation('teachers');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { page, sort, update } = useListSearchParams<TeacherSort>({
    sorts: TEACHER_SORTS,
    defaultSort: '-createdAt',
  });
  const params = useMemo(() => ({ page, pageSize: TEACHER_PAGE_SIZE, sort }), [page, sort]);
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {total === undefined
              ? null
              : t('list.count', { count: total, formatted: formatNumber(total, language) })}
          </p>
          <FormField label={t('list.sortLabel')} className="sm:w-60">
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
              <EmptyState
                icon={BookOpenText}
                title={t('list.emptyTitle')}
                description={t('list.emptyDescription')}
                action={registerLink}
              />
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
