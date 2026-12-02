import type { ColumnDef } from '@tanstack/react-table';
import { Plus, RotateCw, School as SchoolIcon, SearchX } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button, DataTable, Pagination, type DataTableColumnMeta } from '@/components/ui';
import {
  isOrganizationUnavailable,
  ORGANIZATION_ROUTES,
  OrganizationUnavailable,
  useActiveOrganization,
} from '@/features/organizations';
import { getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { SchoolAddressSummary } from '../components/SchoolAddressSummary';
import { SchoolFilters } from '../components/SchoolFilters';
import { SchoolStatusBadge } from '../components/SchoolStatusBadge';
import { useSchoolList } from '../hooks/useSchools';
import { useSchoolListParams } from '../hooks/useSchoolListParams';
import type { School } from '../types/school.types';

const cellClass = (className: string): DataTableColumnMeta => ({ className });

const linkButtonClassName =
  'inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';

/** Schools of the ACTIVE organization: server-side search, filters, sort and pages. */
export default function SchoolsListPage() {
  const { t, i18n } = useTranslation('schools');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const organization = useActiveOrganization();
  const { params, update, filtered } = useSchoolListParams();
  const schools = useSchoolList(params);
  const page = schools.data;

  // A page beyond the last one (e.g. after filtering in another tab) goes to the last page.
  const lastPage = page?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!schools.isPlaceholderData && lastPage > 0 && params.page > lastPage)
      update({ page: lastPage });
  }, [lastPage, params.page, schools.isPlaceholderData, update]);

  const columns = useMemo<ColumnDef<School, unknown>[]>(
    () => [
      {
        id: 'school',
        header: t('list.columns.school'),
        cell: ({ row }) => (
          <div className="min-w-0">
            <Link
              to={ORGANIZATION_ROUTES.school(row.original.id)}
              className="font-medium text-foreground hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {row.original.name}
            </Link>
            <bdi dir="ltr" className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
              {row.original.code}
            </bdi>
          </div>
        ),
      },
      {
        id: 'status',
        header: t('list.columns.status'),
        cell: ({ row }) => <SchoolStatusBadge status={row.original.status} />,
      },
      {
        id: 'address',
        header: t('list.columns.address'),
        cell: ({ row }) => <SchoolAddressSummary school={row.original} />,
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

  if (isOrganizationUnavailable(schools.error)) return <OrganizationUnavailable />;

  const total = page?.meta.total;

  return (
    <PageContainer>
      <PageHeader
        title={t('list.title')}
        description={t('list.description')}
        actions={
          <Link to={ORGANIZATION_ROUTES.SCHOOL_NEW} className={linkButtonClassName}>
            <Plus aria-hidden className="size-4" />
            {t('list.add')}
          </Link>
        }
      />

      <div className="space-y-5">
        <SchoolFilters
          filters={params}
          onChange={update}
          countryId={organization.data?.countryId ?? null}
          filtered={filtered}
        />

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === undefined
            ? null
            : filtered
              ? t('list.matching', { count: total, formatted: formatNumber(total, language) })
              : t('list.count', { count: total, formatted: formatNumber(total, language) })}
        </p>

        {schools.isError && !page ? (
          <Alert
            tone="danger"
            title={t('list.error')}
            action={
              <Button
                variant="secondary"
                size="sm"
                loading={schools.isFetching}
                onClick={() => void schools.refetch()}
              >
                {schools.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                {t('actions.retry', { ns: 'common' })}
              </Button>
            }
          >
            {getErrorMessage(schools.error)}
          </Alert>
        ) : (
          <DataTable
            columns={columns}
            data={page?.items ?? []}
            getRowId={(school) => school.id}
            getRowHref={(school) => ORGANIZATION_ROUTES.school(school.id)}
            caption={t('list.caption')}
            loading={schools.isPending}
            className={schools.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
            empty={
              filtered ? (
                <EmptyState
                  icon={SearchX}
                  title={t('list.noMatchTitle')}
                  description={t('list.noMatchDescription')}
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => update({ search: '', statuses: [], areaId: null })}
                    >
                      {t('list.filters.clear')}
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={SchoolIcon}
                  title={t('list.emptyTitle')}
                  description={t('list.emptyDescription')}
                  action={
                    <Link to={ORGANIZATION_ROUTES.SCHOOL_NEW} className={linkButtonClassName}>
                      <Plus aria-hidden className="size-4" />
                      {t('list.add')}
                    </Link>
                  }
                />
              )
            }
          />
        )}

        {page ? (
          <Pagination
            page={params.page}
            totalPages={page.meta.totalPages}
            total={page.meta.total}
            disabled={schools.isFetching}
            onPageChange={(next) => update({ page: next })}
          />
        ) : null}
      </div>
    </PageContainer>
  );
}
