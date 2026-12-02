import { CalendarCheck2, CalendarPlus, Layers, UserPlus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import {
  Alert,
  Button,
  Combobox,
  ConfirmDialog,
  FormField,
  Pagination,
  Skeleton,
  type ComboboxOption,
} from '@/components/ui';
import { useListSearchParams } from '@/hooks/useListSearchParams';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { CreateSubscriptionDialog } from '../components/BillingDialogs';
import { BillingNav } from '../components/BillingNav';
import { LoadError } from '../components/BillingParts';
import { GroupStatsCard } from '../components/GroupStatsCard';
import { MonthStepper } from '../components/MonthStepper';
import { useCreateMonthly, useGroupStatistics } from '../hooks/useBilling';
import type { BillingMonth, NameSort } from '../types/billing.types';
import { currentBillingMonth, formatMonth, isBillingMonth } from '../utils/month';

const NAME_SORTS: readonly NameSort[] = ['name', '-name'];

/**
 * The current month's subscriptions: create them for every active student at
 * once (`POST …/monthly`, current Africa/Cairo month only), then add a
 * student who has none (`POST …/students/{id}`).
 */
function CurrentMonthPanel({
  month,
  created,
  language,
}: {
  month: BillingMonth;
  created: boolean | null;
  language: string;
}) {
  const { t } = useTranslation('billing');
  const createMonthly = useCreateMonthly();
  const [confirming, setConfirming] = useState(false);
  const [addingOne, setAddingOne] = useState(false);
  const label = formatMonth(month, language);

  if (created === true) {
    return (
      <Alert
        tone="success"
        title={t('bulk.createdTitle', { month: label })}
        action={
          <Button variant="secondary" size="sm" onClick={() => setAddingOne(true)}>
            <UserPlus aria-hidden className="size-4" />
            {t('createOne.open')}
          </Button>
        }
      >
        {t('bulk.createdBody')}
        <CreateSubscriptionDialog
          open={addingOne}
          onOpenChange={setAddingOne}
          month={month}
          language={language}
        />
      </Alert>
    );
  }

  return (
    <section
      aria-labelledby="billing-bulk"
      className="rounded-2xl border border-primary/25 bg-primary-soft/60 p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 gap-3">
          <CalendarPlus aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          <div className="min-w-0 space-y-1">
            <h2 id="billing-bulk" className="font-semibold">
              {t('bulk.title', { month: label })}
            </h2>
            <p className="text-sm text-pretty text-muted-foreground">{t('bulk.description')}</p>
          </div>
        </div>
        <Button className="shrink-0" onClick={() => setConfirming(true)}>
          <CalendarCheck2 aria-hidden className="size-4" />
          {t('bulk.open')}
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={(next) => {
          if (createMonthly.isPending) return;
          if (!next) createMonthly.reset();
          setConfirming(next);
        }}
        title={t('bulk.confirmTitle', { month: label })}
        description={t('bulk.confirmDescription')}
        confirmLabel={t('bulk.confirm')}
        loading={createMonthly.isPending}
        onConfirm={() =>
          createMonthly.mutate(undefined, {
            onSuccess: (result) => {
              toast.success(
                t('bulk.done', {
                  count: result.count,
                  formatted: formatNumber(result.count, language),
                  month: formatMonth(result.month, language),
                }),
              );
              setConfirming(false);
            },
          })
        }
      >
        {createMonthly.isError ? (
          <Alert tone="danger">{getErrorMessage(createMonthly.error)}</Alert>
        ) : null}
      </ConfirmDialog>
    </section>
  );
}

/**
 * Subscriptions & payments overview: for one month (Africa/Cairo, never after
 * the current one), every active group's statistics exactly as the API counts
 * them, with its students. The month, page and order are in the URL.
 */
export default function BillingOverviewPage() {
  const { t, i18n } = useTranslation('billing');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const current = currentBillingMonth();
  const { page, sort, get, update } = useListSearchParams<NameSort>({
    sorts: NAME_SORTS,
    defaultSort: 'name',
  });
  const requested = get('month');
  const month: BillingMonth =
    isBillingMonth(requested) && requested <= current ? requested : current;
  const isCurrent = month === current;
  const groups = useGroupStatistics(month, page, sort);
  const data = groups.data;

  const lastPage = data?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!groups.isPlaceholderData && lastPage > 0 && page > lastPage) update({ page: lastPage });
  }, [lastPage, page, groups.isPlaceholderData, update]);

  const sortOptions = useMemo<ComboboxOption[]>(
    () => NAME_SORTS.map((value) => ({ value, label: t(`overview.sort.${value}`) })),
    [t],
  );
  // Whether the month's bulk creation was done (the same for every group).
  // `undefined` while loading; `null` when there is no group to tell.
  const created =
    !data || groups.isPlaceholderData ? undefined : (data.items[0]?.subscriptionsCreated ?? null);

  return (
    <PageContainer>
      <PageHeader title={t('title')} description={t('description')} />
      <BillingNav />

      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <MonthStepper
            value={month}
            max={current}
            language={language}
            onChange={(next) => update({ extra: { month: next === current ? null : next } })}
          />
          <FormField label={t('overview.sort.label')} className="sm:w-56">
            {(control) => (
              <Combobox
                {...control}
                value={sort}
                onChange={(value) =>
                  update({ sort: NAME_SORTS.find((candidate) => candidate === value) ?? 'name' })
                }
                options={sortOptions}
              />
            )}
          </FormField>
        </div>

        {isCurrent && created !== undefined ? (
          <CurrentMonthPanel key={month} month={month} created={created} language={language} />
        ) : !isCurrent && created === false ? (
          <Alert tone="info">
            {t('overview.notCreated', { month: formatMonth(month, language) })}
          </Alert>
        ) : null}

        {groups.isError && !data ? (
          <LoadError
            title={t('overview.error')}
            error={groups.error}
            retrying={groups.isFetching}
            onRetry={() => void groups.refetch()}
          />
        ) : !data ? (
          <div role="status" className="grid gap-4 lg:grid-cols-2">
            <span className="sr-only">{t('loading')}</span>
            <Skeleton className="h-44 rounded-2xl" />
            <Skeleton className="h-44 rounded-2xl" />
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={Layers}
            title={t('overview.emptyTitle')}
            description={t('overview.emptyDescription')}
          />
        ) : (
          <section aria-labelledby="billing-groups" className="space-y-4">
            <h2 id="billing-groups" className="text-base font-semibold">
              {t('overview.groupsTitle', { month: formatMonth(month, language) })}
            </h2>
            <ul
              className={
                groups.isPlaceholderData
                  ? 'grid items-start gap-4 opacity-60 transition-opacity lg:grid-cols-2'
                  : 'grid items-start gap-4 lg:grid-cols-2'
              }
            >
              {data.items.map((group) => (
                <GroupStatsCard
                  key={`${group.groupId}:${month}`}
                  group={group}
                  month={month}
                  isCurrentMonth={isCurrent}
                  language={language}
                />
              ))}
            </ul>
            <Pagination
              page={page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              disabled={groups.isFetching}
              onPageChange={(next) => update({ page: next })}
            />
          </section>
        )}
      </div>
    </PageContainer>
  );
}
