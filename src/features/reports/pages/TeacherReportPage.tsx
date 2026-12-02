import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge, FormField } from '@/components/ui';

import { reportsApi } from '../api/reports.api';
import { AttendanceCell, FulfilmentCell } from '../components/LearningCells';
import { ReportPage, ReportSection } from '../components/ReportPage';
import { ReportError, ReportHint, ReportSkeleton } from '../components/ReportStates';
import { Count, NUMBER_COLUMN, ReportTable } from '../components/ReportTable';
import { TeacherPicker } from '../components/SubjectPickers';
import { REPORT_PAGE_SIZE, useReportFilters } from '../hooks/useReportFilters';
import { useReport } from '../hooks/useReports';
import type { OrganizationTeacher, TeacherGroupStint } from '../types/report.types';
import { formatBusinessDate } from '../utils/report-format';
import { toReportQuery } from '../utils/report-query';

/**
 * `GET /reports/teacher`: ONE teacher of the active organization, one row per
 * stint in which they taught a group in the period. The API gives no totals
 * across stints, and none are made here (stints can overlap in time).
 */
export default function TeacherReportPage() {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const state = useReportFilters();
  const [teacher, setTeacher] = useState<OrganizationTeacher | null>(null);
  const query = useMemo(
    () =>
      toReportQuery(
        'teacher',
        { ...state.filters, teacherId: teacher?.id ?? null },
        { page: state.page, pageSize: REPORT_PAGE_SIZE },
      ),
    [state.filters, state.page, teacher],
  );
  const ready = state.problem === null && teacher !== null;
  const report = useReport('teacher', query, reportsApi.teacher, { enabled: ready });
  const data = report.data?.report;

  const columns = useMemo<ColumnDef<TeacherGroupStint, unknown>[]>(
    () => [
      {
        id: 'group',
        header: t('columns.group'),
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-medium">{row.original.groupName}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.schoolName ?? t('unnamed.school')}
            </p>
          </div>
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
    [t, language],
  );

  return (
    <ReportPage
      kind="teacher"
      filters={state}
      query={query}
      ready={ready}
      withSchool={false}
      produced={data}
      error={report.error}
      subject={
        <FormField label={t('subject.teacher')} required>
          {(control) => (
            <TeacherPicker
              {...control}
              value={teacher}
              onChange={(next) => {
                setTeacher(next);
                state.setPage(1);
              }}
            />
          )}
        </FormField>
      }
    >
      {teacher === null ? (
        <ReportHint message={t('subject.chooseTeacher')} />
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
          <ReportSection title={data.teacher.name}>
            <p className="text-sm text-muted-foreground">
              {data.teacher.schools.length === 0
                ? t('teacher.noSchools')
                : t('teacher.schools', {
                    schools: data.teacher.schools
                      .map((school) => school.name ?? t('unnamed.school'))
                      .join(t('separator')),
                  })}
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
              busy={report.isPlaceholderData}
              emptyTitle={t('teacher.noGroups')}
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
