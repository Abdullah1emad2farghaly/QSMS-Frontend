import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';

import { Pagination } from '@/components/ui';

import { reportsApi } from '../api/reports.api';
import { ReportPage, ReportSection } from '../components/ReportPage';
import { ReportError, ReportHint, ReportSkeleton } from '../components/ReportStates';
import { REPORTS_ROUTES } from '../constants/routes';
import { REPORT_PAGE_SIZE, useReportFilters } from '../hooks/useReportFilters';
import { useReport } from '../hooks/useReports';
import { formatBusinessDate } from '../utils/report-format';
import { toReportQuery } from '../utils/report-query';
import { StudentSections } from './StudentReportPage';

/**
 * `GET /reports/parent`: one Parent and each of their children's complete
 * student report, for the period chosen. The Parent comes from the Parents
 * list (the only documented source of a `parentId`); the API checks it
 * against the ACTIVE organization (403 REPORT_SCOPE_FORBIDDEN otherwise).
 * Only the children are paginated.
 */
export default function ParentReportPage() {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [searchParams] = useSearchParams();
  const requested = searchParams.get('parentId');
  // Only an id from the address: the API decides whether it is inside the active organization.
  const parentId = requested === null || requested === '' ? null : requested;
  const state = useReportFilters();
  const { setPage } = state;

  // Another Parent starts again from their first children.
  useEffect(() => {
    setPage(1);
  }, [parentId, setPage]);

  const query = useMemo(
    () =>
      toReportQuery(
        'parent',
        { ...state.filters, parentId },
        { page: state.page, pageSize: REPORT_PAGE_SIZE },
      ),
    [state.filters, state.page, parentId],
  );
  const ready = state.problem === null && parentId !== null;
  const report = useReport('parent', query, reportsApi.parent, { enabled: ready });
  const data = report.data?.report;
  const back = { to: REPORTS_ROUTES.report('parents'), label: t('parent.back') };

  return (
    <ReportPage
      kind="parent"
      filters={state}
      query={query}
      ready={ready}
      withSchool={false}
      back={back}
      produced={data}
      error={report.error}
    >
      {parentId === null ? (
        <div className="space-y-3">
          <ReportHint message={t('parent.chooseParent')} />
          <Link
            to={REPORTS_ROUTES.report('parents')}
            className="inline-flex rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {t('parent.openList')}
          </Link>
        </div>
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
          <ReportSection title={data.parent.name} description={t('parent.childrenNote')}>
            {data.parent.children.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('parent.noChildren')}</p>
            ) : (
              <ul className="flex flex-wrap gap-2" aria-label={t('parents.children')}>
                {data.parent.children.map((child) => (
                  <li
                    key={child.id}
                    className="rounded-lg border border-border px-3 py-1.5 text-sm"
                  >
                    {child.name ?? t('unnamed.person')}
                  </li>
                ))}
              </ul>
            )}
          </ReportSection>

          {data.childReports.map((child) => (
            <article
              key={child.student.id}
              aria-label={child.student.name ?? t('unnamed.person')}
              className="space-y-4 border-t border-border pt-6"
            >
              <header className="space-y-1">
                <h2 className="text-lg font-semibold">
                  {child.student.name ?? t('unnamed.person')}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {child.student.schoolName ?? t('unnamed.school')}
                  {t('separator')}
                  {t('student.countedFrom')}{' '}
                  {child.effectiveStartDate
                    ? formatBusinessDate(child.effectiveStartDate, language)
                    : t('student.sinceJoining')}
                </p>
              </header>
              <StudentSections report={child} />
            </article>
          ))}

          <Pagination
            page={state.page}
            totalPages={report.data.meta.totalPages}
            total={report.data.meta.total}
            disabled={report.isFetching}
            onPageChange={setPage}
          />
        </div>
      )}
    </ReportPage>
  );
}
