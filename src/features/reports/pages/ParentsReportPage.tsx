import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { reportsApi } from '../api/reports.api';
import { ReportFigures } from '../components/ReportFigures';
import { ReportPage, ReportSection } from '../components/ReportPage';
import { ReportError, ReportSkeleton } from '../components/ReportStates';
import { Count, NUMBER_COLUMN, ReportTable } from '../components/ReportTable';
import { REPORTS_ROUTES } from '../constants/routes';
import { REPORT_PAGE_SIZE, useReportFilters } from '../hooks/useReportFilters';
import { useReport } from '../hooks/useReports';
import type { ParentListRow } from '../types/report.types';
import { toReportQuery } from '../utils/report-query';

const parentHref = (row: ParentListRow) => REPORTS_ROUTES.parent(row.parentId);

/**
 * `GET /reports/parents` (0.74.0): every Parent linked to the ACTIVE
 * organization, one row each, with their links and children inside it. The
 * API offers no period, search or sort, so none is shown; `schoolId` and
 * `administrativeUnitId` narrow, and the pages come from the API.
 */
export default function ParentsReportPage() {
  const { t } = useTranslation('reports');
  const state = useReportFilters();
  const query = useMemo(
    () => toReportQuery('parents', state.filters, { page: state.page, pageSize: REPORT_PAGE_SIZE }),
    [state.filters, state.page],
  );
  const report = useReport('parents', query, reportsApi.parents);
  const data = report.data?.report;

  const columns = useMemo<ColumnDef<ParentListRow, unknown>[]>(
    () => [
      {
        id: 'parent',
        header: t('parents.parent'),
        cell: ({ row }) => (
          <div className="min-w-0 space-y-0.5">
            <Link
              to={parentHref(row.original)}
              className="rounded-sm font-medium hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {row.original.name ?? t('unnamed.person')}
            </Link>
            {row.original.phone ? (
              <p className="text-xs text-muted-foreground">
                <bdi dir="ltr">{row.original.phone}</bdi>
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: 'children',
        header: t('parents.children'),
        cell: ({ row }) =>
          row.original.children.length === 0 ? (
            <span className="text-muted-foreground">{t('parents.noChildren')}</span>
          ) : (
            <ul className="space-y-0.5">
              {row.original.children.map((child) => (
                <li key={child.studentId} className="break-words">
                  <span>{child.name}</span>
                  {child.schoolName ? (
                    <span className="block text-xs text-muted-foreground">{child.schoolName}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          ),
      },
      {
        id: 'schools',
        header: t('parents.schools'),
        cell: ({ row }) => (
          <span className="break-words">
            {row.original.schools
              .map((school) => school.schoolName ?? t('unnamed.school'))
              .join(t('separator'))}
          </span>
        ),
      },
      {
        id: 'childrenCount',
        header: t('parents.childrenCount'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.childrenCount} />,
      },
    ],
    [t],
  );

  return (
    <ReportPage
      kind="parents"
      filters={state}
      query={query}
      ready
      withSchool
      withPeriod={false}
      produced={data}
      error={report.error}
    >
      {report.isError && !report.data ? (
        <ReportError
          error={report.error}
          retrying={report.isFetching}
          onRetry={() => void report.refetch()}
        />
      ) : !report.data || !data ? (
        <ReportSkeleton />
      ) : (
        <div className="space-y-6" aria-busy={report.isPlaceholderData || undefined}>
          <ReportFigures
            label={t('figures.label')}
            figures={[{ id: 'parents', label: t('parents.total'), value: data.totals.parents }]}
          />
          <ReportSection title={t('parents.rowsTitle')} description={t('parents.rowsDescription')}>
            <ReportTable
              caption={t('parents.rowsTitle')}
              columns={columns}
              rows={data.rows}
              getRowId={(row) => row.parentId}
              getRowHref={parentHref}
              busy={report.isPlaceholderData}
              emptyTitle={t('parents.emptyTitle')}
              emptyDescription={t('parents.emptyDescription')}
              paging={{
                meta: report.data.meta,
                page: state.page,
                onPageChange: state.setPage,
                disabled: report.isFetching,
              }}
            />
          </ReportSection>
        </div>
      )}
    </ReportPage>
  );
}
