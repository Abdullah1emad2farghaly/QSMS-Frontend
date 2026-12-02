import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { reportsApi } from '../api/reports.api';
import { CountsBreakdown } from '../components/CountsBreakdown';
import { ReportFigures } from '../components/ReportFigures';
import { ReportPage, ReportSection } from '../components/ReportPage';
import { ReportError, ReportHint, ReportSkeleton } from '../components/ReportStates';
import { Count, NUMBER_COLUMN, ReportTable } from '../components/ReportTable';
import { useReportFilters } from '../hooks/useReportFilters';
import { useReport } from '../hooks/useReports';
import type { PaymentRow } from '../types/report.types';
import { formatBillingMonth } from '../utils/report-format';
import { toReportQuery } from '../utils/report-query';

/** `GET /reports/payment`: subscriptions and payments per school and billing month (counts, never amounts). */
export default function PaymentReportPage() {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const state = useReportFilters();
  const query = useMemo(() => toReportQuery('payment', state.filters), [state.filters]);
  const ready = state.problem === null;
  const report = useReport('payment', query, reportsApi.payment, { enabled: ready });
  const data = report.data;

  const columns = useMemo<ColumnDef<PaymentRow, unknown>[]>(
    () => [
      {
        id: 'school',
        header: t('columns.school'),
        cell: ({ row }) => row.original.schoolName ?? t('unnamed.school'),
      },
      {
        id: 'month',
        header: t('columns.month'),
        cell: ({ row }) => formatBillingMonth(row.original.month, language),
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
        id: 'subscriptions',
        header: t('payment.subscriptions'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.subscriptions} />,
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
    <ReportPage
      kind="payment"
      filters={state}
      query={query}
      ready={ready}
      withSchool
      produced={data}
      error={report.error}
    >
      {!ready ? (
        <ReportHint message={t('period.completeDates')} />
      ) : report.isError && !data ? (
        <ReportError
          error={report.error}
          retrying={report.isFetching}
          onRetry={() => void report.refetch()}
        />
      ) : !data ? (
        <ReportSkeleton />
      ) : (
        <div className="space-y-6" aria-busy={report.isPlaceholderData || undefined}>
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
          <ReportSection title={t('payment.rowsTitle')} description={t('allRowsNote')}>
            <ReportTable
              caption={t('payment.rowsTitle')}
              columns={columns}
              rows={data.rows}
              getRowId={(row) => `${row.schoolId}-${row.month}`}
              busy={report.isPlaceholderData}
              emptyTitle={t('payment.emptyTitle')}
              emptyDescription={t('emptyDescription')}
            />
          </ReportSection>
        </div>
      )}
    </ReportPage>
  );
}
