import type { ColumnDef } from '@tanstack/react-table';
import { ExternalLink } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Badge, FormField } from '@/components/ui';
import {
  AttendanceCell,
  Count,
  formatBusinessDate,
  FulfilmentCell,
  NUMBER_COLUMN,
  ReportSection,
  ReportTable,
  type TeacherGroupStint,
} from '@/features/reports';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { TeacherPicker } from '@/features/teachers';

import { OutsideNotice } from '../components/OutsideNotice';
import { ReportResult } from '../components/ReportResult';
import { SchoolReportFrame } from '../components/SchoolReportFrame';
import { SubjectLink } from '../components/SubjectLinks';
import { useSchoolReportFilters } from '../hooks/useSchoolReportFilters';
import { useReportSchool, useWholeTeacherReport } from '../hooks/useSchoolReports';
import { toSchoolReportQuery } from '../utils/school-report-query';

/**
 * `GET /reports/teacher`: ONE teacher, one row per time they taught a group of
 * the ACTIVE school in the period. The API reports on every school the manager
 * runs (no `schoolId` parameter), so the whole report is read and only this
 * school's groups are shown; the files are offered only when they hold
 * nothing else. No totals across stints (they can overlap in time).
 */
export default function TeacherReportPage() {
  const { t, i18n } = useTranslation('reports');
  const { t: ts } = useTranslation('schoolReports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { schoolId } = useReportSchool();
  const state = useSchoolReportFilters();
  const { filters } = state;
  const teacherId = state.subject('teacher');
  const query = useMemo(
    () => toSchoolReportQuery('teacher', schoolId, filters, { subjectId: teacherId }),
    [schoolId, filters, teacherId],
  );
  const ready = state.problem === null && teacherId !== null;
  const report = useWholeTeacherReport(query, ready);
  const outside = (report.data?.outside ?? 0) > 0;

  const columns = useMemo<ColumnDef<TeacherGroupStint, unknown>[]>(
    () => [
      {
        id: 'group',
        header: t('columns.group'),
        cell: ({ row }) => (
          <SubjectLink kind="group" id={row.original.groupId} filters={filters}>
            {row.original.groupName}
          </SubjectLink>
        ),
      },
      {
        id: 'taught',
        header: t('teacher.taught'),
        cell: ({ row }) => (
          <span className="flex flex-wrap items-center gap-2">
            {t('student.period', {
              from: formatBusinessDate(row.original.taughtFrom, language),
              to: formatBusinessDate(row.original.taughtTo, language),
            })}
            {row.original.stillTeaching ? (
              <Badge tone="success">{t('teacher.stillTeaching')}</Badge>
            ) : null}
          </span>
        ),
      },
      {
        id: 'teacherAttendance',
        header: t('teacher.ownAttendance'),
        cell: ({ row }) => <AttendanceCell counts={row.original.teacherAttendance} />,
      },
      {
        id: 'students',
        header: t('group.students'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.students} />,
      },
      {
        id: 'attendance',
        header: t('teacher.studentsAttendance'),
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
        id: 'exams',
        header: t('exams.examined'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.exams.examined} />,
      },
    ],
    [t, language, filters],
  );

  return (
    <SchoolReportFrame
      page="teacher"
      kind="teacher"
      state={state}
      query={query}
      ready={ready && report.data !== undefined}
      exportable={!outside}
      exportNote={ts('outside.exportNote')}
      produced={report.data?.report}
      controls={
        <FormField label={t('subject.teacher')} required>
          {(control) => (
            <TeacherPicker
              {...control}
              value={teacherId}
              onChange={(id) => state.setSubject('teacher', id)}
            />
          )}
        </FormField>
      }
    >
      <ReportResult
        hint={
          teacherId === null
            ? t('subject.chooseTeacher')
            : state.problem !== null
              ? t('period.completeDates')
              : null
        }
        report={report}
      >
        {({ report: data }) => (
          <>
            {outside ? <OutsideNotice message={ts('outside.teacher')} /> : null}
            <ReportSection
              title={data.teacher.name}
              aside={
                <Link
                  to={SCHOOL_AREA_ROUTES.teacher(data.teacher.id)}
                  className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {ts('subject.openTeacher')}
                  <ExternalLink aria-hidden className="size-3.5" />
                </Link>
              }
            >
              <p className="text-sm text-muted-foreground">
                {data.teacher.schools.length === 0
                  ? ts('subject.teacherNotLinked')
                  : ts('subject.teacherLinked')}
              </p>
            </ReportSection>
            <ReportSection
              title={t('teacher.groupsTitle')}
              description={t('teacher.groupsDescription')}
            >
              <ReportTable
                caption={t('teacher.groupsTitle')}
                columns={columns}
                rows={data.groups}
                getRowId={(row) => `${row.groupId}-${row.taughtFrom}`}
                emptyTitle={t('teacher.noGroups')}
              />
            </ReportSection>
          </>
        )}
      </ReportResult>
    </SchoolReportFrame>
  );
}
