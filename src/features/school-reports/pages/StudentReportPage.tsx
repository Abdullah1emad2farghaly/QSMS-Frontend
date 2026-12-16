import { ExternalLink, ListChecks } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { FormField } from '@/components/ui';
import {
  formatBusinessDate,
  ReportHint,
  ReportSection,
  reportsApi,
  StudentSections,
} from '@/features/reports';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';

import { ReportResult } from '../components/ReportResult';
import { SchoolReportFrame } from '../components/SchoolReportFrame';
import { StudentChoice } from '../components/SubjectChoices';
import { subjectReportHref } from '../components/SubjectLinks';
import { useSchoolReportFilters } from '../hooks/useSchoolReportFilters';
import { useReportSchool, useSchoolReport } from '../hooks/useSchoolReports';
import { SCHOOL_REPORTS_ROUTES } from '../constants/routes';
import { SUBJECT_PARAM, toSchoolReportQuery, withPeriod } from '../utils/school-report-query';

/**
 * `GET /reports/student`: everything about ONE student of the active school
 * for the period (attendance, memorization, revision, evaluations, exams,
 * subscriptions and groups). Only the exam list is paged. Each group opens
 * its own report.
 */
export default function StudentReportPage() {
  const { t, i18n } = useTranslation('reports');
  const { t: ts } = useTranslation('schoolReports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { schoolId } = useReportSchool();
  const state = useSchoolReportFilters();
  const { filters, page } = state;
  const studentId = state.subject('student');
  const query = useMemo(
    () => toSchoolReportQuery('student', schoolId, filters, { subjectId: studentId, page }),
    [schoolId, filters, studentId, page],
  );
  const ready = state.problem === null && studentId !== null;
  const report = useSchoolReport('student', query, reportsApi.student, { enabled: ready });
  const data = report.data?.report;
  const elsewhere = data !== undefined && data.student.schoolId !== schoolId;
  const groupHref = useCallback(
    (groupId: string) => subjectReportHref('group', groupId, filters),
    [filters],
  );

  return (
    <SchoolReportFrame
      page="student"
      kind="student"
      state={state}
      query={query}
      ready={ready}
      exportable={!elsewhere}
      produced={elsewhere ? undefined : data}
      controls={
        <FormField label={t('subject.student')} required>
          {(control) => (
            <StudentChoice
              {...control}
              value={studentId}
              onChange={(id) => state.setSubject('student', id)}
            />
          )}
        </FormField>
      }
    >
      <ReportResult
        hint={
          studentId === null
            ? ts('subject.chooseStudent')
            : state.problem !== null
              ? t('period.completeDates')
              : null
        }
        report={report}
      >
        {({ report: student, meta }) =>
          student.student.schoolId !== schoolId ? (
            <ReportHint message={ts('subject.notThisSchool')} />
          ) : (
            <>
              <ReportSection
                title={student.student.name ?? t('unnamed.person')}
                aside={
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <Link
                      to={withPeriod(SCHOOL_REPORTS_ROUTES.STUDENT_SESSIONS, filters, {
                        [SUBJECT_PARAM.student]: student.student.id,
                      })}
                      className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <ListChecks aria-hidden className="size-3.5" />
                      {t('sessions.openSessions')}
                    </Link>
                    <Link
                      to={SCHOOL_AREA_ROUTES.student(student.student.id)}
                      className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      {ts('subject.openStudent')}
                      <ExternalLink aria-hidden className="size-3.5" />
                    </Link>
                    <Link
                      to={SCHOOL_AREA_ROUTES.studentRecord(student.student.id)}
                      className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      {ts('subject.openRecord')}
                      <ExternalLink aria-hidden className="size-3.5" />
                    </Link>
                  </div>
                }
              >
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">{t('student.joined')}</dt>
                    <dd className="mt-1 font-medium">
                      {formatBusinessDate(student.student.joinDate, language)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t('student.countedFrom')}</dt>
                    <dd className="mt-1 font-medium">
                      {student.effectiveStartDate
                        ? formatBusinessDate(student.effectiveStartDate, language)
                        : t('student.sinceJoining')}
                    </dd>
                  </div>
                </dl>
              </ReportSection>
              <StudentSections
                report={student}
                groupHref={groupHref}
                examPaging={{
                  meta,
                  page,
                  onPageChange: state.setPage,
                  disabled: report.isFetching,
                }}
              />
            </>
          )
        }
      </ReportResult>
    </SchoolReportFrame>
  );
}
