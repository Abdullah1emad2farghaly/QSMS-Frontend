import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui';
import {
  Count,
  CountsBreakdown,
  NUMBER_COLUMN,
  ReportFigures,
  ReportSection,
  ReportTable,
  reportsApi,
  type AttendanceCounts,
  type AttendanceRow,
} from '@/features/reports';

import { GroupFilter } from '../components/GroupFilter';
import { GroupAttendanceChart, studentAttendanceByGroup } from '../components/ReportCharts';
import { ReportResult } from '../components/ReportResult';
import { SchoolReportFrame } from '../components/SchoolReportFrame';
import { SubjectLink } from '../components/SubjectLinks';
import { useSchoolReportFilters } from '../hooks/useSchoolReportFilters';
import { useReportSchool, useSchoolReport } from '../hooks/useSchoolReports';
import { toSchoolReportQuery } from '../utils/school-report-query';

/**
 * `GET /reports/attendance` for the ACTIVE school (`schoolId`), optionally one
 * group: PRESENT and ABSENT counts per student and teacher in each group. The
 * answer is never paged, so the per-group chart sums every student row.
 */
export default function AttendanceReportPage() {
  const { t } = useTranslation('reports');
  const { t: ts } = useTranslation('schoolReports');
  const { schoolId } = useReportSchool();
  const state = useSchoolReportFilters();
  const { filters } = state;
  const query = useMemo(
    () => toSchoolReportQuery('attendance', schoolId, filters),
    [schoolId, filters],
  );
  const ready = state.problem === null;
  const report = useSchoolReport('attendance', query, reportsApi.attendance, { enabled: ready });

  const columns = useMemo<ColumnDef<AttendanceRow, unknown>[]>(
    () => [
      {
        id: 'subject',
        header: t('columns.person'),
        cell: ({ row }) => (
          <div className="min-w-0">
            <SubjectLink
              kind={row.original.subjectType === 'STUDENT' ? 'student' : 'teacher'}
              id={row.original.subjectId}
              filters={filters}
            >
              {row.original.subjectName ?? t('unnamed.person')}
            </SubjectLink>
            <Badge className="mt-1">
              {t(`attendance.subjectType.${row.original.subjectType}`)}
            </Badge>
          </div>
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
    [t, filters],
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
    <SchoolReportFrame
      page="attendance"
      kind="attendance"
      state={state}
      query={query}
      ready={ready}
      produced={report.data}
      controls={<GroupFilter state={state} />}
    >
      <ReportResult hint={ready ? null : t('period.completeDates')} report={report}>
        {(data) => {
          const byGroup = studentAttendanceByGroup(data.rows);
          return (
            <>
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
              <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                <ReportSection title={t('attendance.breakdownTitle')}>
                  <div className="space-y-8">
                    {breakdown(t('attendance.students'), data.totals.students)}
                    {breakdown(t('attendance.teachers'), data.totals.teachers)}
                  </div>
                </ReportSection>
                <ReportSection
                  title={ts('charts.byGroupTitle')}
                  description={ts('charts.byGroupDescription')}
                >
                  {byGroup.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('attendance.noRecords')}</p>
                  ) : (
                    <GroupAttendanceChart groups={byGroup} />
                  )}
                </ReportSection>
              </div>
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
            </>
          );
        }}
      </ReportResult>
    </SchoolReportFrame>
  );
}
