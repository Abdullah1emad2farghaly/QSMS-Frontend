import type { ColumnDef } from '@tanstack/react-table';
import { Inbox, RotateCw, SearchX } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button, DataTable, Pagination } from '@/components/ui';
import {
  isOrganizationUnavailable,
  ORGANIZATION_ROUTES,
  OrganizationUnavailable,
  useActiveOrganization,
} from '@/features/organizations';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime, formatRelativeTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { SchoolAddressSummary } from '../components/SchoolAddressSummary';
import { SchoolFilters } from '../components/SchoolFilters';
import { useSchoolList } from '../hooks/useSchools';
import { useSchoolListParams } from '../hooks/useSchoolListParams';
import type { School, SchoolStatus } from '../types/school.types';

/** A school request IS a PENDING school (Swagger): the list is `GET /schools?filter[status]=PENDING`. */
const PENDING_ONLY: readonly SchoolStatus[] = ['PENDING'];

/**
 * School requests of the ACTIVE organization waiting for a decision, oldest
 * first by default (the longest wait comes first). Search, area, sort and pages
 * are done by the API.
 */
export default function SchoolRequestsPage() {
  const { t, i18n } = useTranslation('schools');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const organization = useActiveOrganization();
  const { params, update, filtered } = useSchoolListParams({
    fixedStatuses: PENDING_ONLY,
    defaultSort: 'createdAt',
  });
  const requests = useSchoolList(params);
  const page = requests.data;

  const lastPage = page?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!requests.isPlaceholderData && lastPage > 0 && params.page > lastPage)
      update({ page: lastPage });
  }, [lastPage, params.page, requests.isPlaceholderData, update]);

  const columns = useMemo<ColumnDef<School, unknown>[]>(
    () => [
      {
        id: 'school',
        header: t('requests.columns.school'),
        cell: ({ row }) => (
          <div className="min-w-0">
            <Link
              to={ORGANIZATION_ROUTES.schoolRequest(row.original.id)}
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
        id: 'address',
        header: t('list.columns.address'),
        cell: ({ row }) => <SchoolAddressSummary school={row.original} />,
      },
      {
        id: 'source',
        header: t('requests.columns.source'),
        cell: ({ row }) =>
          row.original.applicantUserId === null
            ? t('details.createdByOrganization')
            : (row.original.applicantName ?? t('details.unknownApplicant')),
      },
      {
        id: 'createdAt',
        header: t('requests.columns.submitted'),
        cell: ({ row }) => (
          <time
            dateTime={row.original.createdAt}
            title={formatDateTime(row.original.createdAt, language)}
            className="text-muted-foreground"
          >
            {formatRelativeTime(row.original.createdAt, language)}
          </time>
        ),
      },
    ],
    [t, language],
  );

  if (isOrganizationUnavailable(requests.error)) return <OrganizationUnavailable />;

  const total = page?.meta.total;

  return (
    <PageContainer>
      <PageHeader title={t('requests.title')} description={t('requests.description')} />

      <div className="space-y-5">
        <SchoolFilters
          filters={params}
          onChange={update}
          countryId={organization.data?.countryId ?? null}
          filtered={filtered}
          showStatus={false}
        />

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === undefined
            ? null
            : filtered
              ? t('requests.matching', { count: total, formatted: formatNumber(total, language) })
              : t('requests.count', { count: total, formatted: formatNumber(total, language) })}
        </p>

        {requests.isError && !page ? (
          <Alert
            tone="danger"
            title={t('requests.error')}
            action={
              <Button
                variant="secondary"
                size="sm"
                loading={requests.isFetching}
                onClick={() => void requests.refetch()}
              >
                {requests.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                {t('actions.retry', { ns: 'common' })}
              </Button>
            }
          >
            {getErrorMessage(requests.error)}
          </Alert>
        ) : (
          <DataTable
            columns={columns}
            data={page?.items ?? []}
            getRowId={(school) => school.id}
            getRowHref={(school) => ORGANIZATION_ROUTES.schoolRequest(school.id)}
            caption={t('requests.caption')}
            loading={requests.isPending}
            className={requests.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
            empty={
              filtered ? (
                <EmptyState
                  icon={SearchX}
                  title={t('requests.noMatchTitle')}
                  description={t('list.noMatchDescription')}
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => update({ search: '', areaId: null })}
                    >
                      {t('list.filters.clear')}
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={Inbox}
                  title={t('requests.emptyTitle')}
                  description={t('requests.emptyDescription')}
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
            disabled={requests.isFetching}
            onPageChange={(next) => update({ page: next })}
          />
        ) : null}
      </div>
    </PageContainer>
  );
}
