import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Count,
  CountsBreakdown,
  formatBillingMonth,
  NUMBER_COLUMN,
  ReportFigures,
  ReportSection,
  ReportTable,
  reportsApi,
  type PaymentRow,
} from '@/features/reports';

import { PaymentMonthsChart } from '../components/ReportCharts';
import { ReportResult } from '../components/ReportResult';
import { SchoolReportFrame } from '../components/SchoolReportFrame';
import { useSchoolReportFilters } from '../hooks/useSchoolReportFilters';
import { useReportSchool, useSchoolReport } from '../hooks/useSchoolReports';
import { toSchoolReportQuery } from '../utils/school-report-query';

/**
 * `GET /reports/payment` for the ACTIVE school: subscription statuses and
 * cash payments per billing month. Counts only: the API stores no amount.
 * Reversed payments are counted apart, never removed. Never paged.
 */
export default function PaymentReportPage() {
  const { t, i18n } = useTranslation('reports');
  const { t: ts } = useTranslation('schoolReports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { schoolId } = useReportSchool();
  const state = useSchoolReportFilters();
  const query = useMemo(
    () => toSchoolReportQuery('payment', schoolId, state.filters),
    [schoolId, state.filters],
  );
  const ready = state.problem === null;
  const report = useSchoolReport('payment', query, reportsApi.payment, { enabled: ready });

  const columns = useMemo<ColumnDef<PaymentRow, unknown>[]>(
    () => [
      {
        id: 'month',
        header: t('columns.month'),
        cell: ({ row }) => (
          <span className="font-medium whitespace-nowrap">
            {formatBillingMonth(row.original.month, language)}
          </span>
        ),
      },
      {
        id: 'subscriptions',
        header: t('payment.subscriptions'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.subscriptions} />,
      },
      {
        id: 'paid',
        header: t('payment.paid'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.paid} />,
      },
      {
        id: 'unpaid',
        header: t('payment.unpaid'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.unpaid} />,
      },
      {
        id: 'waived',
        header: t('payment.waived'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.waived} />,
      },
      {
        id: 'recorded',
        header: t('payment.paymentsRecorded'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.paymentsRecorded} />,
      },
      {
        id: 'reversed',
        header: t('payment.paymentsReversed'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.paymentsReversed} />,
      },
    ],
    [t, language],
  );

  return (
    <SchoolReportFrame
      page="payment"
      kind="payment"
      state={state}
      query={query}
      ready={ready}
      produced={report.data}
    >
      <ReportResult hint={ready ? null : t('period.completeDates')} report={report}>
        {(data) => (
          <>
            <ReportFigures
              label={t('figures.label')}
              figures={[
                {
                  id: 'subscriptions',
                  label: t('payment.subscriptions'),
                  value: data.totals.subscriptions,
                },
                { id: 'paid', label: t('payment.paid'), value: data.totals.paid, tone: 'success' },
                {
                  id: 'unpaid',
                  label: t('payment.unpaid'),
                  value: data.totals.unpaid,
                  tone: 'warning',
                },
                { id: 'waived', label: t('payment.waived'), value: data.totals.waived },
                {
                  id: 'recorded',
                  label: t('payment.paymentsRecorded'),
                  value: data.totals.paymentsRecorded,
                },
                {
                  id: 'reversed',
                  label: t('payment.paymentsReversed'),
                  value: data.totals.paymentsReversed,
                  hint: t('payment.reversedHint'),
                },
              ]}
            />
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
              <ReportSection
                title={t('payment.statusTitle')}
                description={t('payment.statusDescription')}
              >
                <CountsBreakdown
                  title={t('payment.subscriptions')}
                  total={data.totals.subscriptions}
                  emptyLabel={t('payment.noSubscriptions')}
                  parts={[
                    {
                      id: 'paid',
                      label: t('payment.paid'),
                      count: data.totals.paid,
                      color: 'bg-success',
                    },
                    {
                      id: 'unpaid',
                      label: t('payment.unpaid'),
                      count: data.totals.unpaid,
                      color: 'bg-warning',
                    },
                    {
                      id: 'waived',
                      label: t('payment.waived'),
                      count: data.totals.waived,
                      color: 'bg-muted-foreground/55',
                    },
                  ]}
                />
              </ReportSection>
              <ReportSection
                title={ts('charts.monthsTitle')}
                description={ts('charts.monthsDescription')}
              >
                {data.rows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('payment.noSubscriptions')}</p>
                ) : (
                  <PaymentMonthsChart rows={data.rows} />
                )}
              </ReportSection>
            </div>
            <ReportSection title={ts('payment.rowsTitle')} description={t('allRowsNote')}>
              <ReportTable
                caption={ts('payment.rowsTitle')}
                columns={columns}
                rows={data.rows}
                getRowId={(row) => `${row.schoolId}-${row.month}`}
                busy={report.isPlaceholderData}
                emptyTitle={t('payment.emptyTitle')}
                emptyDescription={t('emptyDescription')}
              />
            </ReportSection>
          </>
        )}
      </ReportResult>
    </SchoolReportFrame>
  );
}
