import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui';

import { reportsApi } from '../api/reports.api';
import { CountsBreakdown } from '../components/CountsBreakdown';
import { ReportFigures } from '../components/ReportFigures';
import { ReportPage, ReportSection } from '../components/ReportPage';
import { ReportError, ReportHint, ReportSkeleton } from '../components/ReportStates';
import { Count, NUMBER_COLUMN, ReportTable } from '../components/ReportTable';
import { useReportFilters } from '../hooks/useReportFilters';
import { useReport } from '../hooks/useReports';
import type { AttendanceCounts, AttendanceRow } from '../types/report.types';
import { toReportQuery } from '../utils/report-query';

/** `GET /reports/attendance`: PRESENT and ABSENT counts per student and teacher in each group (no rates). */
export default function AttendanceReportPage() {
  const { t } = useTranslation('reports');
  const state = useReportFilters();
  const query = useMemo(() => toReportQuery('attendance', state.filters), [state.filters]);
  const ready = state.problem === null;
  const report = useReport('attendance', query, reportsApi.attendance, { enabled: ready });
  const data = report.data;

  const columns = useMemo<ColumnDef<AttendanceRow, unknown>[]>(
    () => [
      {
        id: 'subject',
        header: t('columns.person'),
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-medium">{row.original.subjectName ?? t('unnamed.person')}</p>
            <Badge className="mt-1">
              {t(`attendance.subjectType.${row.original.subjectType}`)}
            </Badge>
          </div>
        ),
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
        id: 'present',
        header: t('attendance.present'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.present} />,
      },
      {
        id: 'absent',
        header: t('attendance.absent'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.absent} />,
      },
      {
        id: 'total',
        header: t('attendance.total'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.total} />,
      },
    ],
    [t],
  );

  const breakdown = (title: string, counts: AttendanceCounts) => (
    <CountsBreakdown
      title={title}
      total={counts.total}
      emptyLabel={t('attendance.noRecords')}
      parts={[
        {
          id: 'present',
          label: t('attendance.present'),
          count: counts.present,
          color: 'bg-success',
        },
        {
          id: 'absent',
          label: t('attendance.absent'),
          count: counts.absent,
          color: 'bg-destructive',
        },
      ]}
    />
  );

  return (
    <ReportPage
      kind="attendance"
      filters={state}
      query={query}
      ready={ready}
      withSchool
      produced={data}
      error={report.error}
    >
      {!ready ? (
        <ReportHint message={t('period.completeDates')} />
      ) : report.isError && !data ? (
        <ReportError
          error={report.error}
          retrying={report.isFetching}
          onRetry={() => void report.refetch()}
        />
      ) : !data ? (
        <ReportSkeleton />
      ) : (
        <div className="space-y-6" aria-busy={report.isPlaceholderData || undefined}>
          <ReportFigures
            label={t('figures.label')}
            figures={[
              {
                id: 's-present',
                label: t('attendance.studentsPresent'),
                value: data.totals.students.present,
                tone: 'success',
              },
              {
                id: 's-absent',
                label: t('attendance.studentsAbsent'),
                value: data.totals.students.absent,
                tone: 'danger',
              },
              {
                id: 't-present',
                label: t('attendance.teachersPresent'),
                value: data.totals.teachers.present,
                tone: 'success',
              },
              {
                id: 't-absent',
                label: t('attendance.teachersAbsent'),
                value: data.totals.teachers.absent,
                tone: 'danger',
              },
            ]}
          />
          <ReportSection title={t('attendance.breakdownTitle')}>
            <div className="grid gap-8 md:grid-cols-2">
              {breakdown(t('attendance.students'), data.totals.students)}
              {breakdown(t('attendance.teachers'), data.totals.teachers)}
            </div>
          </ReportSection>
          <ReportSection title={t('attendance.rowsTitle')} description={t('allRowsNote')}>
            <ReportTable
              caption={t('attendance.rowsTitle')}
              columns={columns}
              rows={data.rows}
              getRowId={(row) => `${row.subjectType}-${row.subjectId}-${row.groupId}`}
              busy={report.isPlaceholderData}
              emptyTitle={t('attendance.emptyTitle')}
              emptyDescription={t('emptyDescription')}
            />
          </ReportSection>
        </div>
      )}
    </ReportPage>
  );
}
