import type { ColumnDef } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { reportsApi } from '../api/reports.api';
import { useReportFilters, REPORT_PAGE_SIZE } from '../hooks/useReportFilters';
import { useReport } from '../hooks/useReports';
import type { FulfilmentCounts, FulfilmentRow } from '../types/report.types';
import { toReportQuery } from '../utils/report-query';
import { CountsBreakdown } from './CountsBreakdown';
import { ReportFigures } from './ReportFigures';
import { ReportPage, ReportSection } from './ReportPage';
import { ReportError, ReportHint, ReportSkeleton } from './ReportStates';
import { Count, NUMBER_COLUMN, ReportTable } from './ReportTable';

/** The fulfilment state stored with each record: matched the assignment, did not, or nothing was scheduled. */
export function fulfilmentParts(counts: FulfilmentCounts, t: TFunction<'reports'>) {
  return [
    {
      id: 'fulfilled',
      label: t('fulfilment.fulfilled'),
      count: counts.fulfilled,
      color: 'bg-success',
    },
    {
      id: 'notFulfilled',
      label: t('fulfilment.notFulfilled'),
      count: counts.notFulfilled,
      color: 'bg-warning',
    },
    {
      id: 'unscheduled',
      label: t('fulfilment.unscheduled'),
      count: counts.unscheduled,
      color: 'bg-muted-foreground/55',
    },
  ];
}

/**
 * `GET /reports/memorization` and `/reports/revision`: records counted by
 * fulfilment state, per student and group. Paginated rows; totals cover every row.
 */
export function FulfilmentReport({ kind }: { kind: 'memorization' | 'revision' }) {
  const { t } = useTranslation('reports');
  const state = useReportFilters();
  const query = useMemo(
    () => toReportQuery(kind, state.filters, { page: state.page, pageSize: REPORT_PAGE_SIZE }),
    [kind, state.filters, state.page],
  );
  const ready = state.problem === null;
  const report = useReport(
    kind,
    query,
    kind === 'memorization' ? reportsApi.memorization : reportsApi.revision,
    {
      enabled: ready,
    },
  );
  const data = report.data?.report;

  const columns = useMemo<ColumnDef<FulfilmentRow, unknown>[]>(
    () => [
      {
        id: 'student',
        header: t('columns.student'),
        cell: ({ row }) => row.original.studentName ?? t('unnamed.person'),
      },
      {
        id: 'group',
        header: t('columns.group'),
        cell: ({ row }) => row.original.groupName ?? t('unnamed.group'),
      },
      {
        id: 'school',
        header: t('columns.school'),
        cell: ({ row }) => row.original.schoolName ?? t('unnamed.school'),
      },
      {
        id: 'records',
        header: t('fulfilment.records'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.records} />,
      },
      {
        id: 'fulfilled',
        header: t('fulfilment.fulfilled'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.fulfilled} />,
      },
      {
        id: 'notFulfilled',
        header: t('fulfilment.notFulfilled'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.notFulfilled} />,
      },
      {
        id: 'unscheduled',
        header: t('fulfilment.unscheduled'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.unscheduled} />,
      },
    ],
    [t],
  );

  return (
    <ReportPage
      kind={kind}
      filters={state}
      query={query}
      ready={ready}
      withSchool
      produced={data}
      error={report.error}
    >
      {!ready ? (
        <ReportHint message={t('period.completeDates')} />
      ) : report.isError && !report.data ? (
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
            figures={[
              { id: 'records', label: t('fulfilment.records'), value: data.totals.records },
              {
                id: 'fulfilled',
                label: t('fulfilment.fulfilled'),
                value: data.totals.fulfilled,
                tone: 'success',
              },
              {
                id: 'notFulfilled',
                label: t('fulfilment.notFulfilled'),
                value: data.totals.notFulfilled,
                tone: 'warning',
              },
              {
                id: 'unscheduled',
                label: t('fulfilment.unscheduled'),
                value: data.totals.unscheduled,
              },
            ]}
          />
          <ReportSection
            title={t('fulfilment.breakdownTitle')}
            description={t('fulfilment.breakdownDescription')}
          >
            <CountsBreakdown
              title={t('fulfilment.records')}
              total={data.totals.records}
              emptyLabel={t('fulfilment.noRecords')}
              parts={fulfilmentParts(data.totals, t)}
            />
          </ReportSection>
          <ReportSection title={t('fulfilment.rowsTitle')} description={t('pagedRowsNote')}>
            <ReportTable
              caption={t('fulfilment.rowsTitle')}
              columns={columns}
              rows={data.rows}
              getRowId={(row) => `${row.studentId}-${row.groupId}`}
              busy={report.isPlaceholderData}
              emptyTitle={t('fulfilment.emptyTitle')}
              emptyDescription={t('emptyDescription')}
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
