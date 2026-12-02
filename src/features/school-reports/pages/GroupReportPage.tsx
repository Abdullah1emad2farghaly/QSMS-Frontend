import type { ColumnDef } from '@tanstack/react-table';
import { ExternalLink } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { FormField } from '@/components/ui';
import {
  AttendanceCell,
  Count,
  CountsBreakdown,
  FulfilmentCell,
  NUMBER_COLUMN,
  ReportFigures,
  ReportHint,
  ReportSection,
  ReportTable,
  reportsApi,
  ScoreBars,
  type GroupReport,
} from '@/features/reports';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';

import { ReportResult } from '../components/ReportResult';
import { SchoolReportFrame } from '../components/SchoolReportFrame';
import { GroupChoice } from '../components/SubjectChoices';
import { SubjectLink } from '../components/SubjectLinks';
import { useSchoolReportFilters } from '../hooks/useSchoolReportFilters';
import { useReportSchool, useSchoolReport } from '../hooks/useSchoolReports';
import { toSchoolReportQuery } from '../utils/school-report-query';

type RosterRow = GroupReport['students'][number];

/**
 * `GET /reports/group`: ONE group of the active school (chosen here, or
 * opened from another report). Every student assigned in the period, paged;
 * `totals` cover the whole roster. Each student opens their own report.
 */
export default function GroupReportPage() {
  const { t } = useTranslation('reports');
  const { t: ts } = useTranslation('schoolReports');
  const { schoolId } = useReportSchool();
  const state = useSchoolReportFilters();
  const { filters, page } = state;
  const groupId = state.subject('group');
  const query = useMemo(
    () => toSchoolReportQuery('group', schoolId, filters, { subjectId: groupId, page }),
    [schoolId, filters, groupId, page],
  );
  const ready = state.problem === null && groupId !== null;
  const report = useSchoolReport('group', query, reportsApi.group, { enabled: ready });
  const data = report.data?.report;
  // The API's scope is every school the manager runs: only this school's group is shown.
  const elsewhere = data !== undefined && data.group.schoolId !== schoolId;

  const columns = useMemo<ColumnDef<RosterRow, unknown>[]>(
    () => [
      {
        id: 'student',
        header: t('columns.student'),
        cell: ({ row }) => (
          <SubjectLink kind="student" id={row.original.studentId} filters={filters}>
            {row.original.name}
          </SubjectLink>
        ),
      },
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
    [t, filters],
  );

  return (
    <SchoolReportFrame
      page="group"
      kind="group"
      state={state}
      query={query}
      ready={ready}
      exportable={!elsewhere}
      produced={elsewhere ? undefined : data}
      controls={
        <FormField label={t('subject.group')} required>
          {(control) => (
            <GroupChoice
              {...control}
              value={groupId}
              onChange={(id) => state.setSubject('group', id)}
            />
          )}
        </FormField>
      }
    >
      <ReportResult
        hint={
          groupId === null
            ? ts('subject.chooseGroup')
            : state.problem !== null
              ? t('period.completeDates')
              : null
        }
        report={report}
      >
        {({ report: group, meta }) =>
          group.group.schoolId !== schoolId ? (
            <ReportHint message={ts('subject.notThisSchool')} />
          ) : (
            <>
              <ReportSection
                title={group.group.name}
                aside={
                  <Link
                    to={SCHOOL_AREA_ROUTES.group(group.group.id)}
                    className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {ts('subject.openGroup')}
                    <ExternalLink aria-hidden className="size-3.5" />
                  </Link>
                }
              >
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">{t('group.teacher')}</dt>
                    <dd className="mt-1 font-medium">
                      {group.group.teacherName ?? t('group.noTeacher')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{ts('subject.status')}</dt>
                    <dd className="mt-1 font-medium">
                      {ts(
                        `choices.groupStatus.${group.group.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE'}`,
                      )}
                    </dd>
                  </div>
                </dl>
              </ReportSection>
              <ReportFigures
                label={t('figures.label')}
                figures={[
                  { id: 'students', label: t('group.students'), value: group.totals.students },
                  {
                    id: 'present',
                    label: t('attendance.present'),
                    value: group.totals.attendance.present,
                    tone: 'success',
                  },
                  {
                    id: 'absent',
                    label: t('attendance.absent'),
                    value: group.totals.attendance.absent,
                    tone: 'danger',
                  },
                  {
                    id: 'evaluations',
                    label: t('evaluation.evaluations'),
                    value: group.totals.evaluations.evaluations,
                  },
                  { id: 'exams', label: t('exams.examined'), value: group.totals.exams.examined },
                ]}
              />
              <div className="grid gap-6 xl:grid-cols-2">
                <ReportSection
                  title={t('evaluation.averagesTitle')}
                  description={t('evaluation.averagesDescription')}
                >
                  <ScoreBars figures={group.totals.evaluations} />
                </ReportSection>
                {group.teacherAttendance ? (
                  <ReportSection title={t('group.teacherAttendance')}>
                    <CountsBreakdown
                      title={group.group.teacherName ?? t('group.teacher')}
                      total={group.teacherAttendance.total}
                      emptyLabel={t('attendance.noRecords')}
                      parts={[
                        {
                          id: 'present',
                          label: t('attendance.present'),
                          count: group.teacherAttendance.present,
                          color: 'bg-success',
                        },
                        {
                          id: 'absent',
                          label: t('attendance.absent'),
                          count: group.teacherAttendance.absent,
                          color: 'bg-destructive',
                        },
                      ]}
                    />
                  </ReportSection>
                ) : null}
              </div>
              <ReportSection
                title={t('group.rosterTitle')}
                description={t('group.rosterDescription')}
              >
                <ReportTable
                  caption={t('group.rosterTitle')}
                  columns={columns}
                  rows={group.students}
                  getRowId={(row) => row.studentId}
                  busy={report.isPlaceholderData}
                  emptyTitle={t('group.noStudents')}
                  paging={{ meta, page, onPageChange: state.setPage, disabled: report.isFetching }}
                />
              </ReportSection>
            </>
          )
        }
      </ReportResult>
    </SchoolReportFrame>
  );
}
