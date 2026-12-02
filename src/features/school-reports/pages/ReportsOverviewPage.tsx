import type { UseQueryResult } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { PageContainer, PageHeader } from '@/components/shared';
import { FormField, Skeleton } from '@/components/ui';
import { ParentPicker } from '@/features/parents';
import {
  CountsBreakdown,
  formatBusinessDate,
  fulfilmentParts,
  reportsApi,
  ScoreBars,
  type ReportKind,
  type ReportPeriod,
} from '@/features/reports';
import { TeacherPicker } from '@/features/teachers';
import { formatNumber } from '@/lib/utils/format-number';

import { PaymentMonthsChart } from '../components/ReportCharts';
import { ReportFiltersBar } from '../components/ReportFiltersBar';
import { SchoolReportError } from '../components/ReportResult';
import { SchoolReportsNav } from '../components/SchoolReportsNav';
import { GroupChoice, StudentChoice } from '../components/SubjectChoices';
import { subjectReportHref } from '../components/SubjectLinks';
import { SCHOOL_REPORTS_ROUTES } from '../constants/routes';
import { useSchoolReportFilters } from '../hooks/useSchoolReportFilters';
import { useReportSchool, useSchoolReport } from '../hooks/useSchoolReports';
import {
  toSchoolReportQuery,
  withPeriod,
  type SchoolReportFilters,
} from '../utils/school-report-query';

/** One report's headline on the overview: its own loading and error, and a way into the full report. */
function PulseCard<TData>({
  kind,
  filters,
  report,
  className,
  children,
}: {
  kind: ReportKind;
  filters: SchoolReportFilters;
  report: UseQueryResult<TData>;
  className?: string;
  children: (data: TData) => ReactNode;
}) {
  const { t } = useTranslation('schoolReports');
  const { t: tr } = useTranslation('reports');
  const titleId = `pulse-${kind}`;
  return (
    <section
      aria-labelledby={titleId}
      className={`flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-5 shadow-card ${className ?? ''}`}
    >
      <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <h2 id={titleId} className="text-base font-semibold">
          {t(`pages.${kind}.nav`)}
        </h2>
        <Link
          to={withPeriod(SCHOOL_REPORTS_ROUTES.report(kind), filters)}
          aria-label={t('overview.openReport', { report: t(`pages.${kind}.nav`) })}
          className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {t('overview.open')}
          <ArrowRight aria-hidden className="size-3.5 rtl:rotate-180" />
        </Link>
      </header>
      <div className="flex-1" aria-busy={report.isPlaceholderData || undefined}>
        {report.isError && report.data === undefined ? (
          <SchoolReportError report={report} />
        ) : report.data === undefined ? (
          <div role="status" className="space-y-3">
            <span className="sr-only">{tr('loading')}</span>
            <Skeleton className="h-3 w-full rounded-full" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : (
          children(report.data)
        )}
      </div>
    </section>
  );
}

/** "Covers 1 Dec 2026 to 31 Dec 2026", from the period the API reports it used. */
function Covered({ period }: { period: ReportPeriod | undefined }) {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  if (!period) return null;
  return (
    <p className="text-sm text-muted-foreground">
      {period.startDate && period.endDate
        ? t('covered.range', {
            from: formatBusinessDate(period.startDate, language),
            to: formatBusinessDate(period.endDate, language),
          })
        : t('covered.allTime')}
    </p>
  );
}

/**
 * Reports of the active school at a glance, for one period: the documented
 * totals of the attendance, memorization, revision, evaluation and payment
 * reports (each `totals` covers every row of its report), then the way into
 * the report of one group, student, teacher or parent.
 */
export default function ReportsOverviewPage() {
  const { t, i18n } = useTranslation('schoolReports');
  const { t: tr } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const navigate = useNavigate();
  const { schoolId } = useReportSchool();
  const state = useSchoolReportFilters();
  // The overview has no group filter: it is the whole school.
  const filters = useMemo(() => ({ ...state.filters, group: null }), [state.filters]);
  const ready = state.problem === null;

  // The same queries as the full reports' first pages, so opening one reuses the answer.
  const queries = useMemo(
    () => ({
      attendance: toSchoolReportQuery('attendance', schoolId, filters),
      memorization: toSchoolReportQuery('memorization', schoolId, filters),
      revision: toSchoolReportQuery('revision', schoolId, filters),
      evaluation: toSchoolReportQuery('evaluation', schoolId, filters),
      payment: toSchoolReportQuery('payment', schoolId, filters),
    }),
    [schoolId, filters],
  );
  const options = { enabled: ready };
  const attendance = useSchoolReport(
    'attendance',
    queries.attendance,
    reportsApi.attendance,
    options,
  );
  const memorization = useSchoolReport(
    'memorization',
    queries.memorization,
    reportsApi.memorization,
    options,
  );
  const revision = useSchoolReport('revision', queries.revision, reportsApi.revision, options);
  const evaluation = useSchoolReport(
    'evaluation',
    queries.evaluation,
    reportsApi.evaluation,
    options,
  );
  const payment = useSchoolReport('payment', queries.payment, reportsApi.payment, options);

  const open = (kind: 'group' | 'student' | 'teacher' | 'parent', id: string | null) => {
    if (id) void navigate(subjectReportHref(kind, id, filters));
  };

  return (
    <PageContainer>
      <SchoolReportsNav current="overview" filters={filters} />
      <PageHeader title={t('pages.overview.title')} description={t('pages.overview.description')} />
      <div className="space-y-6">
        <ReportFiltersBar state={state} />

        {ready ? (
          <>
            <Covered period={attendance.data?.period ?? payment.data?.period} />
            <div className="grid gap-6 lg:grid-cols-2">
              <PulseCard kind="attendance" filters={filters} report={attendance}>
                {(data) => (
                  <div className="space-y-6">
                    <CountsBreakdown
                      title={tr('attendance.students')}
                      total={data.totals.students.total}
                      emptyLabel={tr('attendance.noRecords')}
                      parts={[
                        {
                          id: 'present',
                          label: tr('attendance.present'),
                          count: data.totals.students.present,
                          color: 'bg-success',
                        },
                        {
                          id: 'absent',
                          label: tr('attendance.absent'),
                          count: data.totals.students.absent,
                          color: 'bg-destructive',
                        },
                      ]}
                    />
                    <CountsBreakdown
                      title={tr('attendance.teachers')}
                      total={data.totals.teachers.total}
                      emptyLabel={tr('attendance.noRecords')}
                      parts={[
                        {
                          id: 'present',
                          label: tr('attendance.present'),
                          count: data.totals.teachers.present,
                          color: 'bg-success',
                        },
                        {
                          id: 'absent',
                          label: tr('attendance.absent'),
                          count: data.totals.teachers.absent,
                          color: 'bg-destructive',
                        },
                      ]}
                    />
                  </div>
                )}
              </PulseCard>

              <PulseCard kind="payment" filters={filters} report={payment}>
                {(data) => (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      {t('overview.subscriptionsLine', {
                        subscriptions: formatNumber(data.totals.subscriptions, language),
                        recorded: formatNumber(data.totals.paymentsRecorded, language),
                        reversed: formatNumber(data.totals.paymentsReversed, language),
                      })}
                    </p>
                    {data.rows.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {tr('payment.noSubscriptions')}
                      </p>
                    ) : (
                      <PaymentMonthsChart rows={data.rows} />
                    )}
                  </div>
                )}
              </PulseCard>

              {(
                [
                  ['memorization', memorization],
                  ['revision', revision],
                ] as const
              ).map(([kind, query]) => (
                <PulseCard key={kind} kind={kind} filters={filters} report={query}>
                  {({ report }) => (
                    <CountsBreakdown
                      title={tr('fulfilment.records')}
                      total={report.totals.records}
                      emptyLabel={tr('fulfilment.noRecords')}
                      parts={fulfilmentParts(report.totals, tr)}
                    />
                  )}
                </PulseCard>
              ))}

              <PulseCard
                kind="evaluation"
                filters={filters}
                report={evaluation}
                className="lg:col-span-2"
              >
                {({ report }) => (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      {t('overview.evaluationsLine', {
                        count: report.totals.evaluations,
                        formatted: formatNumber(report.totals.evaluations, language),
                      })}
                    </p>
                    <ScoreBars figures={report.totals} />
                  </div>
                )}
              </PulseCard>
            </div>
          </>
        ) : (
          <p role="status" className="text-sm text-muted-foreground">
            {tr('period.completeDates')}
          </p>
        )}

        <section
          aria-labelledby="reports-one"
          className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-card"
        >
          <div className="space-y-1">
            <h2 id="reports-one" className="text-base font-semibold">
              {t('overview.oneTitle')}
            </h2>
            <p className="text-sm text-pretty text-muted-foreground">
              {t('overview.oneDescription')}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <FormField label={tr('subject.group')}>
              {(control) => (
                <GroupChoice {...control} value={null} onChange={(id) => open('group', id)} />
              )}
            </FormField>
            <FormField label={tr('subject.student')}>
              {(control) => (
                <StudentChoice {...control} value={null} onChange={(id) => open('student', id)} />
              )}
            </FormField>
            <FormField label={tr('subject.teacher')}>
              {(control) => (
                <TeacherPicker {...control} value={null} onChange={(id) => open('teacher', id)} />
              )}
            </FormField>
            <FormField label={t('subject.parent')}>
              {(control) => (
                <ParentPicker
                  {...control}
                  value={null}
                  onChange={(parent) => open('parent', parent?.id ?? null)}
                />
              )}
            </FormField>
          </div>
        </section>
      </div>
    </PageContainer>
  );
}
