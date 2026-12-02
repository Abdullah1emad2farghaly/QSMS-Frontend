import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Count,
  CountsBreakdown,
  fulfilmentParts,
  NUMBER_COLUMN,
  ReportFigures,
  ReportSection,
  ReportTable,
  reportsApi,
  type FulfilmentRow,
} from '@/features/reports';

import { useSchoolReportFilters } from '../hooks/useSchoolReportFilters';
import { useReportSchool, useSchoolReport } from '../hooks/useSchoolReports';
import { toSchoolReportQuery } from '../utils/school-report-query';
import { GroupFilter } from './GroupFilter';
import { ReportResult } from './ReportResult';
import { SchoolReportFrame } from './SchoolReportFrame';
import { SubjectLink } from './SubjectLinks';

/**
 * `GET /reports/memorization` and `/reports/revision` for the ACTIVE school,
 * optionally one group: records by the fulfilment state stored with each.
 * Rows come in pages; the totals cover every row.
 */
export function FulfilmentReport({ kind }: { kind: 'memorization' | 'revision' }) {
  const { t } = useTranslation('reports');
  const { schoolId } = useReportSchool();
  const state = useSchoolReportFilters();
  const { filters, page } = state;
  const query = useMemo(
    () => toSchoolReportQuery(kind, schoolId, filters, { page }),
    [kind, schoolId, filters, page],
  );
  const ready = state.problem === null;
  const report = useSchoolReport(
    kind,
    query,
    kind === 'memorization' ? reportsApi.memorization : reportsApi.revision,
    { enabled: ready },
  );

  const columns = useMemo<ColumnDef<FulfilmentRow, unknown>[]>(
    () => [
      {
        id: 'student',
        header: t('columns.student'),
        cell: ({ row }) => (
          <SubjectLink kind="student" id={row.original.studentId} filters={filters}>
            {row.original.studentName ?? t('unnamed.person')}
          </SubjectLink>
        ),
      },
      {
        id: 'group',
        header: t('columns.group'),
        cell: ({ row }) => (
          <SubjectLink kind="group" id={row.original.groupId} filters={filters}>
            {row.original.groupName ?? t('unnamed.group')}
          </SubjectLink>
        ),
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
    [t, filters],
  );

  return (
    <SchoolReportFrame
      page={kind}
      kind={kind}
      state={state}
      query={query}
      ready={ready}
      produced={report.data?.report}
      controls={<GroupFilter state={state} />}
    >
      <ReportResult hint={ready ? null : t('period.completeDates')} report={report}>
        {({ report: data, meta }) => (
          <>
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
                  meta,
                  page,
                  onPageChange: state.setPage,
                  disabled: report.isFetching,
                }}
              />
            </ReportSection>
          </>
        )}
      </ReportResult>
    </SchoolReportFrame>
  );
}
