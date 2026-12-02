import type { ColumnDef } from '@tanstack/react-table';
import { ListChecks, SearchX, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import {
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
import { formatNumber } from '@/lib/utils/format-number';

import { SubscriptionStatusBadge } from '../components/Badges';
import { BillingNav } from '../components/BillingNav';
import { FilterGroup, LoadError, MonthFilter, StudentName } from '../components/BillingParts';
import { SubscriptionActions } from '../components/SubscriptionActions';
import { BILLING_ROUTES } from '../constants/routes';
import { BILLING_PAGE_SIZE, useSubscriptionList } from '../hooks/useBilling';
import {
  SUBSCRIPTION_SORTS,
  SUBSCRIPTION_STATUSES,
  type Subscription,
  type SubscriptionListParams,
  type SubscriptionSort,
  type SubscriptionStatus,
} from '../types/billing.types';
import { currentBillingMonth, formatMonth, isBillingMonth } from '../utils/month';

const cellClass = (className: string): DataTableColumnMeta => ({ className });
const isStatus = (value: string): value is SubscriptionStatus =>
  (SUBSCRIPTION_STATUSES as readonly string[]).includes(value);

/** The student of a subscription: its `studentName` when given, otherwise read. */
function SubscriptionStudent({ subscription }: { subscription: Subscription }) {
  return subscription.studentName ? (
    <span className="font-medium break-words">{subscription.studentName}</span>
  ) : (
    <StudentName studentId={subscription.studentId} link={false} />
  );
}

/**
 * Subscriptions of the active school (`GET /subscriptions/schools/{id}`),
 * filtered by month, status and student and sorted by month through the API;
 * all in the URL.
 */
export default function SubscriptionsListPage() {
  const { t, i18n } = useTranslation('billing');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const current = currentBillingMonth();
  const { page, sort, get, update } = useListSearchParams<SubscriptionSort>({
    sorts: SUBSCRIPTION_SORTS,
    defaultSort: '-month',
  });
  const monthParam = get('month');
  const statusParam = get('status') ?? '';
  const studentParam = get('student');
  const params = useMemo<SubscriptionListParams>(
    () => ({
      page,
      pageSize: BILLING_PAGE_SIZE,
      sort,
      month: isBillingMonth(monthParam) ? monthParam : null,
      statuses: SUBSCRIPTION_STATUSES.filter((status) =>
        statusParam.split(',').filter(isStatus).includes(status),
      ),
      studentId: studentParam || null,
    }),
    [page, sort, monthParam, statusParam, studentParam],
  );
  const filtered = params.month !== null || params.statuses.length > 0 || params.studentId !== null;
  const subscriptions = useSubscriptionList(params);
  const data = subscriptions.data;

  const lastPage = data?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!subscriptions.isPlaceholderData && lastPage > 0 && page > lastPage)
      update({ page: lastPage });
  }, [lastPage, page, subscriptions.isPlaceholderData, update]);

  const statusOptions = useMemo<ComboboxOption[]>(
    () =>
      SUBSCRIPTION_STATUSES.map((status) => ({
        value: status,
        label: t(`subscriptionStatus.${status}`),
      })),
    [t],
  );
  const sortOptions = useMemo<ComboboxOption[]>(
    () => SUBSCRIPTION_SORTS.map((value) => ({ value, label: t(`subscriptions.sort.${value}`) })),
    [t],
  );
  const clearFilters = () => update({ extra: { month: null, status: null, student: null } });

  const columns = useMemo<ColumnDef<Subscription, unknown>[]>(
    () => [
      {
        id: 'student',
        header: t('subscriptions.columns.student'),
        cell: ({ row }) => (
          <Link
            to={BILLING_ROUTES.subscription(row.original.id)}
            className="hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <SubscriptionStudent subscription={row.original} />
          </Link>
        ),
      },
      {
        id: 'month',
        header: t('subscriptions.columns.month'),
        meta: cellClass('whitespace-nowrap'),
        cell: ({ row }) => formatMonth(row.original.month, language),
      },
      {
        id: 'status',
        header: t('subscriptions.columns.status'),
        cell: ({ row }) => <SubscriptionStatusBadge status={row.original.status} />,
      },
      {
        id: 'actions',
        header: t('subscriptions.columns.actions'),
        cell: ({ row }) =>
          row.original.status === 'UNPAID' ? (
            <SubscriptionActions
              subscription={{
                id: row.original.id,
                status: row.original.status,
                studentName: row.original.studentName ?? t('student.thisStudent'),
                month: row.original.month,
              }}
              language={language}
            />
          ) : (
            <span className="text-sm text-muted-foreground">{t('subscriptions.noAction')}</span>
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
                        status: SUBSCRIPTION_STATUSES.filter((status) =>
                          statuses.includes(status),
                        ).join(','),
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
                      sort: SUBSCRIPTION_SORTS.find((candidate) => candidate === value) ?? '-month',
                    })
                  }
                  options={sortOptions}
                />
              )}
            </FormField>
          </div>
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
            : t(filtered ? 'subscriptions.matching' : 'subscriptions.count', {
                count: total,
                formatted: formatNumber(total, language),
              })}
        </p>

        {subscriptions.isError && !data ? (
          <LoadError
            title={t('subscriptions.error')}
            error={subscriptions.error}
            retrying={subscriptions.isFetching}
            onRetry={() => void subscriptions.refetch()}
          />
        ) : (
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            getRowId={(subscription) => subscription.id}
            caption={t('subscriptions.caption')}
            loading={subscriptions.isPending}
            className={
              subscriptions.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined
            }
            empty={
              filtered ? (
                <EmptyState
                  icon={SearchX}
                  title={t('subscriptions.noMatchTitle')}
                  description={t('subscriptions.noMatchDescription')}
                  action={
                    <Button variant="secondary" size="sm" onClick={clearFilters}>
                      {t('filters.clear')}
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={ListChecks}
                  title={t('subscriptions.emptyTitle')}
                  description={t('subscriptions.emptyDescription')}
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
            disabled={subscriptions.isFetching}
            onPageChange={(next) => update({ page: next })}
          />
        ) : null}
      </div>
    </PageContainer>
  );
}
