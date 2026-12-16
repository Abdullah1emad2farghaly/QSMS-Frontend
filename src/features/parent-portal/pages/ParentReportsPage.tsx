import { ExternalLink, GraduationCap, ListChecks } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState, QueryContent } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import { Pagination } from '@/components/ui';
import {
  ExportButtons,
  formatBusinessDate,
  ReportHint,
  ReportSection,
  ReportSkeleton,
  StudentSections,
} from '@/features/reports';

import { ReportCoverage } from '../components/ReportCoverage';
import { ReportPeriodCard } from '../components/ReportPeriodCard';
import { PARENT_AREA_ROUTES } from '../constants/routes';
import { useParentReport } from '../hooks/useParentReports';
import { useReportPeriod } from '../hooks/useReportPeriod';
import { toParentReportQuery, withPeriod } from '../utils/report-query';

const linkClassName =
  'inline-flex items-center gap-1.5 rounded-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/**
 * The caller's own PARENT report (`GET /reports/parent`, no `parentId`): every
 * child, each with their complete student report for the period (attendance,
 * memorization, revision, evaluations, exam results, group history; never
 * subscriptions, which the API keeps from Parents). Children come in pages;
 * the files (`/csv`, `/xlsx`) are the same report, complete.
 */
export default function ParentReportsPage() {
  const { t, i18n } = useTranslation('parentPortal');
  const { t: tr } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const period = useReportPeriod();
  const query = useMemo(
    () => toParentReportQuery(period.value, { page: period.page }),
    [period.value, period.page],
  );
  const ready = period.problem === null;
  const report = useParentReport(query, ready);

  return (
    <PageContainer>
      <PageHeader
        title={t('reports.title')}
        description={t('reports.description')}
        actions={
          <ExportButtons kind="parent" query={query} ready={ready && report.data !== undefined} />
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

                {data.parent.children.length === 0 ? (
                  <div className="rounded-2xl border border-border bg-surface shadow-card">
                    <EmptyState
                      icon={GraduationCap}
                      title={t('reports.noChildrenTitle')}
                      description={t('reports.noChildrenDescription')}
                    />
                  </div>
                ) : (
                  <ReportSection title={data.parent.name} description={t('reports.childrenLine')}>
                    <ul className="flex flex-wrap gap-2" aria-label={t('reports.childrenLabel')}>
                      {data.parent.children.map((child) => (
                        <li
                          key={child.id}
                          className="rounded-lg border border-border px-3 py-1.5 text-sm"
                        >
                          <Link
                            to={withPeriod(PARENT_AREA_ROUTES.childReport(child.id), period.value)}
                            className={linkClassName}
                          >
                            {child.name ?? tr('unnamed.person')}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </ReportSection>
                )}

                {data.childReports.map((child) => (
                  <article
                    key={child.student.id}
                    aria-label={child.student.name ?? tr('unnamed.person')}
                    className="space-y-4 border-t border-border pt-6"
                  >
                    <header className="flex flex-wrap items-end justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">
                          {child.student.name ?? tr('unnamed.person')}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                          {child.student.schoolName ?? tr('unnamed.school')}
                          {' · '}
                          {tr('student.countedFrom')}{' '}
                          {child.effectiveStartDate
                            ? formatBusinessDate(child.effectiveStartDate, language)
                            : tr('student.sinceJoining')}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        <Link
                          to={withPeriod(
                            PARENT_AREA_ROUTES.childSessions(child.student.id),
                            period.value,
                          )}
                          className={`${linkClassName} text-sm`}
                        >
                          <ListChecks aria-hidden className="size-3.5" />
                          {tr('sessions.openSessions')}
                        </Link>
                        <Link
                          to={withPeriod(
                            PARENT_AREA_ROUTES.childReport(child.student.id),
                            period.value,
                          )}
                          className={`${linkClassName} text-sm`}
                        >
                          {t('reports.openChild')}
                          <ExternalLink aria-hidden className="size-3.5" />
                        </Link>
                      </div>
                    </header>
                    <StudentSections report={child} />
                  </article>
                ))}

                {meta.totalPages > 1 ? (
                  <Pagination
                    page={period.page}
                    totalPages={meta.totalPages}
                    total={meta.total}
                    disabled={report.isFetching}
                    onPageChange={period.setPage}
                  />
                ) : null}
              </div>
            )}
          </QueryContent>
        )}
      </div>
    </PageContainer>
  );
}
