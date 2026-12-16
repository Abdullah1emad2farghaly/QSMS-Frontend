import { BarChart3, ExternalLink } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { FormField } from '@/components/ui';
import {
  formatBusinessDate,
  ReportHint,
  ReportSection,
  reportsApi,
  StudentSessions,
} from '@/features/reports';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';

import { ReportResult } from '../components/ReportResult';
import { SchoolReportFrame } from '../components/SchoolReportFrame';
import { StudentChoice } from '../components/SubjectChoices';
import { subjectReportHref } from '../components/SubjectLinks';
import { useSchoolReportFilters } from '../hooks/useSchoolReportFilters';
import { useReportSchool, useSchoolReport } from '../hooks/useSchoolReports';
import { toSchoolReportQuery } from '../utils/school-report-query';

const linkClassName =
  'inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/**
 * `GET /reports/student/sessions` (0.91.0): ONE student of the active school,
 * one card per session of the period (attendance, memorization and revision
 * assigned and recited, the evaluation), oldest first, a page of sessions at a
 * time; the files hold every session. It takes the same query as the student
 * report (period, `studentId`, page), and links to it for the same student.
 */
export default function StudentSessionsReportPage() {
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
  const report = useSchoolReport('studentSessions', query, reportsApi.studentSessions, {
    enabled: ready,
  });
  const data = report.data?.report;
  const elsewhere = data !== undefined && data.student.schoolId !== schoolId;

  return (
    <SchoolReportFrame
      page="studentSessions"
      kind="studentSessions"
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
        {({ report: sessions, meta }) =>
          sessions.student.schoolId !== schoolId ? (
            <ReportHint message={ts('subject.notThisSchool')} />
          ) : (
            <>
              <ReportSection
                title={sessions.student.name ?? t('unnamed.person')}
                aside={
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <Link
                      to={subjectReportHref('student', sessions.student.id, filters)}
                      className={linkClassName}
                    >
                      <BarChart3 aria-hidden className="size-3.5" />
                      {t('sessions.openSummary')}
                    </Link>
                    <Link
                      to={SCHOOL_AREA_ROUTES.student(sessions.student.id)}
                      className={linkClassName}
                    >
                      {ts('subject.openStudent')}
                      <ExternalLink aria-hidden className="size-3.5" />
                    </Link>
                  </div>
                }
              >
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">{t('student.joined')}</dt>
                    <dd className="mt-1 font-medium">
                      {formatBusinessDate(sessions.student.joinDate, language)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t('student.countedFrom')}</dt>
                    <dd className="mt-1 font-medium">
                      {sessions.effectiveStartDate
                        ? formatBusinessDate(sessions.effectiveStartDate, language)
                        : t('student.sinceJoining')}
                    </dd>
                  </div>
                </dl>
              </ReportSection>
              <StudentSessions
                report={sessions}
                meta={meta}
                onPageChange={state.setPage}
                disabled={report.isFetching}
              />
            </>
          )
        }
      </ReportResult>
    </SchoolReportFrame>
  );
}
