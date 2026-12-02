import type { ColumnDef } from '@tanstack/react-table';
import { CreditCard, SearchX, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import {
  Alert,
  Button,
  Combobox,
  DataTable,
  FormField,
  Pagination,
  type ComboboxOption,
  type DataTableColumnMeta,
} from '@/components/ui';
import { StudentPicker } from '@/features/students';
import { useListSearchParams } from '@/hooks/useListSearchParams';
import { formatDateTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import { ActorName } from '../components/ActorName';
import { PaymentStatusBadge } from '../components/Badges';
import { BillingNav } from '../components/BillingNav';
import { FilterGroup, LoadError, MonthFilter, StudentName } from '../components/BillingParts';
import { BILLING_ROUTES } from '../constants/routes';
import { BILLING_PAGE_SIZE, usePaymentList } from '../hooks/useBilling';
import {
  PAYMENT_SORTS,
  PAYMENT_STATUSES,
  type Payment,
  type PaymentListParams,
  type PaymentSort,
  type PaymentStatus,
} from '../types/billing.types';
import { currentBillingMonth, formatMonth, isBillingMonth } from '../utils/month';

const cellClass = (className: string): DataTableColumnMeta => ({ className });
const isStatus = (value: string): value is PaymentStatus =>
  (PAYMENT_STATUSES as readonly string[]).includes(value);

/**
 * Payments of the active school (`GET /payments/schools/{id}`), reversed ones
 * included, filtered by month, status, student or subscription and sorted by
 * when they were recorded; all in the URL. There are no amounts in the API.
 */
export default function PaymentsListPage() {
  const { t, i18n } = useTranslation('billing');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const current = currentBillingMonth();
  const { page, sort, get, update } = useListSearchParams<PaymentSort>({
    sorts: PAYMENT_SORTS,
    defaultSort: '-recordedAt',
  });
  const monthParam = get('month');
  const statusParam = get('status') ?? '';
  const studentParam = get('student');
  const subscriptionParam = get('subscription');
  const params = useMemo<PaymentListParams>(
    () => ({
      page,
      pageSize: BILLING_PAGE_SIZE,
      sort,
      month: isBillingMonth(monthParam) ? monthParam : null,
      statuses: PAYMENT_STATUSES.filter((status) =>
        statusParam.split(',').filter(isStatus).includes(status),
      ),
      studentId: studentParam || null,
      subscriptionId: subscriptionParam || null,
    }),
    [page, sort, monthParam, statusParam, studentParam, subscriptionParam],
  );
  const filtered =
    params.month !== null ||
    params.statuses.length > 0 ||
    params.studentId !== null ||
    params.subscriptionId !== null;
  const payments = usePaymentList(params);
  const data = payments.data;

  const lastPage = data?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!payments.isPlaceholderData && lastPage > 0 && page > lastPage) update({ page: lastPage });
  }, [lastPage, page, payments.isPlaceholderData, update]);

  const statusOptions = useMemo<ComboboxOption[]>(
    () =>
      PAYMENT_STATUSES.map((status) => ({ value: status, label: t(`paymentStatus.${status}`) })),
    [t],
  );
  const sortOptions = useMemo<ComboboxOption[]>(
    () => PAYMENT_SORTS.map((value) => ({ value, label: t(`payments.sort.${value}`) })),
    [t],
  );
  const clearFilters = () =>
    update({ extra: { month: null, status: null, student: null, subscription: null } });

  const columns = useMemo<ColumnDef<Payment, unknown>[]>(
    () => [
      {
        id: 'student',
        header: t('payments.columns.student'),
        cell: ({ row }) => <StudentName studentId={row.original.studentId} link={false} />,
      },
      {
        id: 'month',
        header: t('payments.columns.month'),
        meta: cellClass('whitespace-nowrap'),
        cell: ({ row }) => formatMonth(row.original.month, language),
      },
      {
        id: 'status',
        header: t('payments.columns.status'),
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-2">
            <PaymentStatusBadge status={row.original.status} />
            <span className="text-xs text-muted-foreground">
              {t(`method.${row.original.method}`)}
            </span>
          </div>
        ),
      },
      {
        id: 'recorded',
        header: t('payments.columns.recorded'),
        cell: ({ row }) => (
          <div className="min-w-0">
            <Link
              to={BILLING_ROUTES.payment(row.original.id)}
              className="font-medium whitespace-nowrap tabular-nums hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {formatDateTime(row.original.recordedAt, language)}
            </Link>
            <p className="text-xs text-muted-foreground">
              <ActorName userId={row.original.recordedBy} />
            </p>
          </div>
        ),
      },
    ],
    [t, language],
  );

  const total = data?.meta.total;

  return (
    <PageContainer>
      <PageHeader title={t('title')} description={t('description')} />
      <BillingNav />

      <div className="space-y-5">
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <FilterGroup legend={t('filters.month')}>
              <MonthFilter
                value={params.month}
                max={current}
                language={language}
                onChange={(month) => update({ extra: { month } })}
              />
            </FilterGroup>
            <FormField label={t('filters.status')}>
              {(control) => (
                <Combobox
                  {...control}
                  multiple
                  clearable
                  value={params.statuses}
                  onChange={(statuses) =>
                    update({
                      extra: {
                        status: PAYMENT_STATUSES.filter((status) => statuses.includes(status)).join(
                          ',',
                        ),
                      },
                    })
                  }
                  options={statusOptions}
                  placeholder={t('filters.anyStatus')}
                />
              )}
            </FormField>
            <FormField label={t('filters.student')} hint={t('filters.studentHint')}>
              {(control) => (
                <StudentPicker
                  {...control}
                  value={params.studentId}
                  onChange={(id) => update({ extra: { student: id } })}
                />
              )}
            </FormField>
            <FormField label={t('filters.sort')}>
              {(control) => (
                <Combobox
                  {...control}
                  value={sort}
                  onChange={(value) =>
                    update({
                      sort: PAYMENT_SORTS.find((candidate) => candidate === value) ?? '-recordedAt',
                    })
                  }
                  options={sortOptions}
                />
              )}
            </FormField>
          </div>
          {params.subscriptionId !== null ? (
            <Alert
              tone="info"
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => update({ extra: { subscription: null } })}
                >
                  {t('payments.allSubscriptions')}
                </Button>
              }
            >
              {t('payments.oneSubscription')}{' '}
              <Link
                to={BILLING_ROUTES.subscription(params.subscriptionId)}
                className="font-medium text-primary hover:underline"
              >
                {t('payments.openSubscription')}
              </Link>
            </Alert>
          ) : null}
          {filtered ? (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X aria-hidden className="size-3.5" />
              {t('filters.clear')}
            </Button>
          ) : null}
        </div>

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === undefined
            ? null
            : t(filtered ? 'payments.matching' : 'payments.count', {
                count: total,
                formatted: formatNumber(total, language),
              })}
        </p>

        {payments.isError && !data ? (
          <LoadError
            title={t('payments.error')}
            error={payments.error}
            retrying={payments.isFetching}
            onRetry={() => void payments.refetch()}
          />
        ) : (
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            getRowId={(payment) => payment.id}
            getRowHref={(payment) => BILLING_ROUTES.payment(payment.id)}
            caption={t('payments.caption')}
            loading={payments.isPending}
            className={payments.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
            empty={
              filtered ? (
                <EmptyState
                  icon={SearchX}
                  title={t('payments.noMatchTitle')}
                  description={t('payments.noMatchDescription')}
                  action={
                    <Button variant="secondary" size="sm" onClick={clearFilters}>
                      {t('filters.clear')}
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={CreditCard}
                  title={t('payments.emptyTitle')}
                  description={t('payments.emptyDescription')}
                />
              )
            }
          />
        )}

        {data ? (
          <Pagination
            page={page}
            totalPages={data.meta.totalPages}
            total={data.meta.total}
            disabled={payments.isFetching}
            onPageChange={(next) => update({ page: next })}
          />
        ) : null}
      </div>
    </PageContainer>
  );
}
