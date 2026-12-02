import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField } from '@/components/ui';
import { SchoolPicker, type School } from '@/features/schools';

import { reportsApi } from '../api/reports.api';
import { CountsBreakdown } from '../components/CountsBreakdown';
import { AttendanceCell, FulfilmentCell } from '../components/LearningCells';
import { ReportFigures } from '../components/ReportFigures';
import { ReportPage, ReportSection } from '../components/ReportPage';
import { ReportError, ReportHint, ReportSkeleton } from '../components/ReportStates';
import { Count, NUMBER_COLUMN, ReportTable } from '../components/ReportTable';
import { ScoreBars } from '../components/ScoreBars';
import { GroupPicker } from '../components/SubjectPickers';
import { REPORT_PAGE_SIZE, useReportFilters } from '../hooks/useReportFilters';
import { useReport } from '../hooks/useReports';
import type { GroupReport, SelectorGroup } from '../types/report.types';
import { toReportQuery } from '../utils/report-query';

type RosterRow = GroupReport['students'][number];

/**
 * `GET /reports/group`: ONE group of the active organization. The roster
 * (everyone assigned in the period) is paginated; `totals` cover all of it.
 */
export default function GroupReportPage() {
  const { t } = useTranslation('reports');
  const state = useReportFilters();
  const [school, setSchool] = useState<School | null>(null);
  const [group, setGroup] = useState<SelectorGroup | null>(null);
  const query = useMemo(
    () =>
      toReportQuery(
        'group',
        { ...state.filters, groupId: group?.id ?? null },
        { page: state.page, pageSize: REPORT_PAGE_SIZE },
      ),
    [state.filters, state.page, group],
  );
  const ready = state.problem === null && group !== null;
  const report = useReport('group', query, reportsApi.group, { enabled: ready });
  const data = report.data?.report;

  const columns = useMemo<ColumnDef<RosterRow, unknown>[]>(
    () => [
      { id: 'student', header: t('columns.student'), cell: ({ row }) => row.original.name },
      {
        id: 'attendance',
        header: t('attendance.title'),
        cell: ({ row }) => <AttendanceCell counts={row.original.attendance} />,
      },
      {
        id: 'memorization',
        header: t('student.memorizationTitle'),
        cell: ({ row }) => <FulfilmentCell counts={row.original.memorization} />,
      },
      {
        id: 'revision',
        header: t('student.revisionTitle'),
        cell: ({ row }) => <FulfilmentCell counts={row.original.revision} />,
      },
      {
        id: 'evaluations',
        header: t('evaluation.evaluations'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.evaluations.evaluations} />,
      },
      {
        id: 'exams',
        header: t('exams.examined'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.exams.examined} />,
      },
    ],
    [t],
  );

  return (
    <ReportPage
      kind="group"
      filters={state}
      query={query}
      ready={ready}
      withSchool={false}
      produced={data}
      error={report.error}
      subject={
        <>
          <FormField label={t('subject.school')} hint={t('subject.schoolHint')} required>
            {(control) => (
              <SchoolPicker
                {...control}
                value={school}
                onChange={(next) => {
                  setSchool(next);
                  setGroup(null);
                  state.setPage(1);
                }}
              />
            )}
          </FormField>
          <FormField label={t('subject.group')} required>
            {(control) => (
              <GroupPicker
                {...control}
                schoolId={school?.id ?? null}
                value={group}
                onChange={(next) => {
                  setGroup(next);
                  state.setPage(1);
                }}
              />
            )}
          </FormField>
        </>
      }
    >
      {group === null ? (
        <ReportHint message={t('subject.chooseGroup')} />
      ) : state.problem !== null ? (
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
          <ReportSection title={data.group.name}>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">{t('columns.school')}</dt>
                <dd className="mt-1 font-medium">{data.group.schoolName ?? t('unnamed.school')}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('group.teacher')}</dt>
                <dd className="mt-1 font-medium">
                  {data.group.teacherName ?? t('group.noTeacher')}
                </dd>
              </div>
            </dl>
          </ReportSection>
          <ReportFigures
            label={t('figures.label')}
            figures={[
              { id: 'students', label: t('group.students'), value: data.totals.students },
              {
                id: 'present',
                label: t('attendance.present'),
                value: data.totals.attendance.present,
                tone: 'success',
              },
              {
                id: 'absent',
                label: t('attendance.absent'),
                value: data.totals.attendance.absent,
                tone: 'danger',
              },
              {
                id: 'evaluations',
                label: t('evaluation.evaluations'),
                value: data.totals.evaluations.evaluations,
              },
              { id: 'exams', label: t('exams.examined'), value: data.totals.exams.examined },
            ]}
          />
          <div className="grid gap-6 xl:grid-cols-2">
            <ReportSection
              title={t('evaluation.averagesTitle')}
              description={t('evaluation.averagesDescription')}
            >
              <ScoreBars figures={data.totals.evaluations} />
            </ReportSection>
            {data.teacherAttendance ? (
              <ReportSection title={t('group.teacherAttendance')}>
                <CountsBreakdown
                  title={data.group.teacherName ?? t('group.teacher')}
                  total={data.teacherAttendance.total}
                  emptyLabel={t('attendance.noRecords')}
                  parts={[
                    {
                      id: 'present',
                      label: t('attendance.present'),
                      count: data.teacherAttendance.present,
                      color: 'bg-success',
                    },
                    {
                      id: 'absent',
                      label: t('attendance.absent'),
                      count: data.teacherAttendance.absent,
                      color: 'bg-destructive',
                    },
                  ]}
                />
              </ReportSection>
            ) : null}
          </div>
          <ReportSection title={t('group.rosterTitle')} description={t('group.rosterDescription')}>
            <ReportTable
              caption={t('group.rosterTitle')}
              columns={columns}
              rows={data.students}
              getRowId={(row) => row.studentId}
              busy={report.isPlaceholderData}
              emptyTitle={t('group.noStudents')}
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
