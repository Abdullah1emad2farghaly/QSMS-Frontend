import type { ColumnDef } from '@tanstack/react-table';
import { Link2Off, UserPlus, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  Pagination,
  type DataTableColumnMeta,
} from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { BillingNav } from '../components/BillingNav';
import { LoadError } from '../components/BillingParts';
import { RegisterCollectorDialog } from '../components/RegisterCollectorDialog';
import { useCollectorList, useUnlinkCollector } from '../hooks/useBilling';
import type { Collector, CollectorRegistration } from '../types/billing.types';

const cellClass = (className: string): DataTableColumnMeta => ({ className });

/**
 * Ends ONE Collector's link to the active school after a confirmation that
 * says what it does and does not do (the account, its role and its other
 * schools are untouched).
 */
function UnlinkCollector({ collector }: { collector: Collector }) {
  const { t } = useTranslation('billing');
  const unlink = useUnlinkCollector();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label={t('collectors.unlink.openFor', { name: collector.name })}
      >
        <Link2Off aria-hidden className="size-4" />
        {t('collectors.unlink.open')}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (unlink.isPending) return;
          if (!next) unlink.reset();
          setOpen(next);
        }}
        title={t('collectors.unlink.title', { name: collector.name })}
        description={t('collectors.unlink.description')}
        confirmLabel={t('collectors.unlink.confirm')}
        tone="danger"
        loading={unlink.isPending}
        onConfirm={() =>
          unlink.mutate(collector.userId, {
            onSuccess: () => {
              toast.success(t('collectors.unlink.done', { name: collector.name }));
              setOpen(false);
            },
          })
        }
      >
        {unlink.isError ? <Alert tone="danger">{getErrorMessage(unlink.error)}</Alert> : null}
      </ConfirmDialog>
    </>
  );
}

/**
 * Collectors linked to the active school (`GET …/collectors`): register one
 * (a new or a matching existing account; no password is ever shown) and end
 * a link to this school only.
 */
export default function CollectorsPage() {
  const { t, i18n } = useTranslation('billing');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [searchParams, setSearchParams] = useSearchParams();
  const parsed = Number.parseInt(searchParams.get('page') ?? '', 10);
  const page = Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
  const setPage = useCallback(
    (next: number) =>
      setSearchParams(
        (current) => {
          const params = new URLSearchParams(current);
          if (next > 1) params.set('page', String(next));
          else params.delete('page');
          return params;
        },
        { replace: true },
      ),
    [setSearchParams],
  );
  const collectors = useCollectorList(page);
  const data = collectors.data;
  const [registering, setRegistering] = useState(false);
  const [outcome, setOutcome] = useState<CollectorRegistration | null>(null);

  const lastPage = data?.meta.totalPages ?? 0;
  useEffect(() => {
    if (!collectors.isPlaceholderData && lastPage > 0 && page > lastPage) setPage(lastPage);
  }, [lastPage, page, collectors.isPlaceholderData, setPage]);

  const columns = useMemo<ColumnDef<Collector, unknown>[]>(
    () => [
      {
        id: 'name',
        header: t('collectors.columns.name'),
        cell: ({ row }) => <span className="font-medium break-words">{row.original.name}</span>,
      },
      {
        id: 'phone',
        header: t('collectors.columns.phone'),
        meta: cellClass('whitespace-nowrap'),
        cell: ({ row }) => (
          <a
            href={`tel:${row.original.phone}`}
            dir="ltr"
            className="tabular-nums hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {row.original.phone}
          </a>
        ),
      },
      {
        id: 'actions',
        header: t('collectors.columns.actions'),
        cell: ({ row }) => <UnlinkCollector collector={row.original} />,
      },
    ],
    [t],
  );

  const registerButton = (
    <Button onClick={() => setRegistering(true)}>
      <UserPlus aria-hidden className="size-4" />
      {t('collectors.register.open')}
    </Button>
  );
  const total = data?.meta.total;

  return (
    <PageContainer>
      <PageHeader title={t('title')} description={t('description')} />
      <BillingNav />

      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h2 className="text-lg font-semibold">{t('collectors.title')}</h2>
            <p className="max-w-prose text-sm text-pretty text-muted-foreground">
              {t('collectors.description')}
            </p>
          </div>
          {registerButton}
        </div>

        {outcome ? (
          <Alert
            tone="success"
            title={t(
              outcome.accountCreated
                ? 'collectors.outcome.new-account.title'
                : 'collectors.outcome.existing-account.title',
              { name: outcome.collector.name },
            )}
            action={
              <Button variant="ghost" size="sm" onClick={() => setOutcome(null)}>
                {t('actions.close', { ns: 'common' })}
              </Button>
            }
          >
            {t(
              outcome.accountCreated
                ? 'collectors.outcome.new-account.body'
                : 'collectors.outcome.existing-account.body',
            )}
          </Alert>
        ) : null}

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === undefined
            ? null
            : t('collectors.count', { count: total, formatted: formatNumber(total, language) })}
        </p>

        {collectors.isError && !data ? (
          <LoadError
            title={t('collectors.error')}
            error={collectors.error}
            retrying={collectors.isFetching}
            onRetry={() => void collectors.refetch()}
          />
        ) : (
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            getRowId={(collector) => collector.userId}
            caption={t('collectors.caption')}
            loading={collectors.isPending}
            className={collectors.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
            empty={
              <EmptyState
                icon={Users}
                title={t('collectors.emptyTitle')}
                description={t('collectors.emptyDescription')}
                action={registerButton}
              />
            }
          />
        )}

        {data ? (
          <Pagination
            page={page}
            totalPages={data.meta.totalPages}
            total={data.meta.total}
            disabled={collectors.isFetching}
            onPageChange={setPage}
          />
        ) : null}
      </div>

      <RegisterCollectorDialog
        open={registering}
        onOpenChange={setRegistering}
        onRegistered={setOutcome}
      />
    </PageContainer>
  );
}
