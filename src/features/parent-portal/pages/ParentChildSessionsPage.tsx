import { ArrowLeft, BarChart3 } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { QueryContent } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import {
  ExportButtons,
  formatBusinessDate,
  ReportHint,
  ReportSection,
  ReportSkeleton,
  StudentSessions,
} from '@/features/reports';

import { ReportCoverage } from '../components/ReportCoverage';
import { ReportPeriodCard } from '../components/ReportPeriodCard';
import { PARENT_AREA_ROUTES } from '../constants/routes';
import { useChildSessionsReport } from '../hooks/useParentReports';
import { useReportPeriod } from '../hooks/useReportPeriod';
import { toParentReportQuery, withPeriod } from '../utils/report-query';

/**
 * One of the caller's children, session by session
 * (`GET /reports/student/sessions`, 0.91.0): for each session of the period,
 * the attendance, the memorization and revision assigned and recited, and the
 * evaluation with the Teacher's note, oldest first, a page of sessions at a
 * time; the files hold every session. Another student is refused by the API
 * (`403 REPORT_SCOPE_FORBIDDEN`) and shown as a failure.
 */
export default function ParentChildSessionsPage() {
  const { t, i18n } = useTranslation('parentPortal');
  const { t: tr } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { studentId = '' } = useParams();
  const period = useReportPeriod();
  const query = useMemo(
    () => toParentReportQuery(period.value, { studentId, page: period.page }),
    [period.value, period.page, studentId],
  );
  const ready = period.problem === null && studentId !== '';
  const report = useChildSessionsReport(query, ready);

  return (
    <PageContainer>
      <Link
        to={withPeriod(PARENT_AREA_ROUTES.REPORTS, period.value)}
        className="mb-4 inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
        {t('reports.back')}
      </Link>
      <PageHeader
        title={t('reports.sessionsTitle')}
        description={t('reports.sessionsDescription')}
        actions={
          <ExportButtons
            kind="studentSessions"
            query={query}
            ready={ready && report.data !== undefined}
          />
        }
      />
      <div className="space-y-6">
        <ReportPeriodCard value={period.value} problem={period.problem} onChange={period.update} />

        {!ready ? (
          <ReportHint message={tr('period.completeDates')} />
        ) : (
          <QueryContent
            query={report}
            errorTitle={tr('errors.title')}
            skeleton={<ReportSkeleton />}
          >
            {({ report: data, meta }) => (
              <div className="space-y-6" aria-busy={report.isPlaceholderData || undefined}>
                <ReportCoverage period={data.period} generatedAt={data.generatedAt} />
                <ReportSection
                  title={data.student.name ?? tr('unnamed.person')}
                  aside={
                    <Link
                      to={withPeriod(PARENT_AREA_ROUTES.childReport(data.student.id), period.value)}
                      className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <BarChart3 aria-hidden className="size-3.5" />
                      {tr('sessions.openSummary')}
                    </Link>
                  }
                >
                  <dl className="grid gap-4 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-muted-foreground">{tr('columns.school')}</dt>
                      <dd className="mt-1 font-medium">
                        {data.student.schoolName ?? tr('unnamed.school')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">{tr('student.joined')}</dt>
                      <dd className="mt-1 font-medium">
                        {formatBusinessDate(data.student.joinDate, language)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">{tr('student.countedFrom')}</dt>
                      <dd className="mt-1 font-medium">
                        {data.effectiveStartDate
                          ? formatBusinessDate(data.effectiveStartDate, language)
                          : tr('student.sinceJoining')}
                      </dd>
                    </div>
                  </dl>
                </ReportSection>
                <StudentSessions
                  report={data}
                  meta={meta}
                  onPageChange={period.setPage}
                  disabled={report.isFetching}
                />
              </div>
            )}
          </QueryContent>
        )}
      </div>
    </PageContainer>
  );
}
