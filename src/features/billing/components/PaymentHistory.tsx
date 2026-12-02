import { Banknote, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button, Skeleton } from '@/components/ui';
import { formatDateTime } from '@/lib/utils/format-date';

import { BILLING_ROUTES } from '../constants/routes';
import { usePaymentList } from '../hooks/useBilling';
import type { Payment } from '../types/billing.types';
import { ActorName } from './ActorName';
import { PaymentStatusBadge } from './Badges';
import { ReversePaymentDialog } from './BillingDialogs';
import { LoadError } from './BillingParts';

/** Reverses a SUCCESSFUL payment after a reason; nothing for a reversed one. */
export function ReversePaymentAction({
  payment,
  studentName,
  language,
}: {
  payment: Payment;
  studentName: string;
  language: string;
}) {
  const { t } = useTranslation('billing');
  const [open, setOpen] = useState(false);
  if (payment.status !== 'SUCCESSFUL') return null;
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Undo2 aria-hidden className="size-4" />
        {t('reverse.open')}
      </Button>
      <ReversePaymentDialog
        open={open}
        onOpenChange={setOpen}
        paymentId={payment.id}
        studentName={studentName}
        month={payment.month}
        language={language}
      />
    </>
  );
}

/** One payment as a history entry: method, when, by whom, and any reversal. */
export function PaymentEntry({
  payment,
  studentName,
  language,
  linkToPayment = true,
}: {
  payment: Payment;
  studentName: string;
  language: string;
  linkToPayment?: boolean;
}) {
  const { t } = useTranslation('billing');
  const reversed = payment.status === 'REVERSED';
  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 gap-3">
        <span
          aria-hidden
          className={
            reversed
              ? 'flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground'
              : 'flex size-9 shrink-0 items-center justify-center rounded-full bg-success-soft text-success'
          }
        >
          {reversed ? <Undo2 className="size-4" /> : <Banknote className="size-4" />}
        </span>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {linkToPayment ? (
              <Link
                to={BILLING_ROUTES.payment(payment.id)}
                className="font-medium hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {t(`method.${payment.method}`)}
              </Link>
            ) : (
              <span className="font-medium">{t(`method.${payment.method}`)}</span>
            )}
            <PaymentStatusBadge status={payment.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {t('payment.recordedLine', { date: formatDateTime(payment.recordedAt, language) })} ·{' '}
            <ActorName userId={payment.recordedBy} />
          </p>
          {reversed && payment.reversedAt ? (
            <p className="text-sm text-muted-foreground">
              {t('payment.reversedLine', { date: formatDateTime(payment.reversedAt, language) })}
              {payment.reversedBy ? (
                <>
                  {' '}
                  · <ActorName userId={payment.reversedBy} />
                </>
              ) : null}
            </p>
          ) : null}
          {reversed && payment.reversalReason ? (
            <p className="rounded-md bg-muted px-3 py-2 text-sm break-words whitespace-pre-line">
              <span className="font-medium">{t('payment.reason')}: </span>
              {payment.reversalReason}
            </p>
          ) : null}
        </div>
      </div>
      <div className="shrink-0">
        <ReversePaymentAction payment={payment} studentName={studentName} language={language} />
      </div>
    </li>
  );
}

/**
 * Every payment of one subscription, newest first (`GET /payments/schools/{id}`
 * with `filter[subscriptionId]`). Reversed payments stay as history.
 */
export function PaymentHistory({
  subscriptionId,
  studentName,
  language,
}: {
  subscriptionId: string;
  studentName: string;
  language: string;
}) {
  const { t } = useTranslation('billing');
  const payments = usePaymentList({
    page: 1,
    pageSize: 100,
    sort: '-recordedAt',
    month: null,
    statuses: [],
    studentId: null,
    subscriptionId,
  });

  if (payments.isError && !payments.data) {
    return (
      <div className="p-5">
        <LoadError
          title={t('history.error')}
          error={payments.error}
          retrying={payments.isFetching}
          onRetry={() => void payments.refetch()}
        />
      </div>
    );
  }
  if (!payments.data) {
    return (
      <div role="status" className="space-y-2 p-5">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  if (payments.data.items.length === 0) {
    return <p className="px-5 py-6 text-sm text-muted-foreground">{t('history.empty')}</p>;
  }
  const more = payments.data.meta.total > payments.data.items.length;
  return (
    <>
      <ul className="divide-y divide-border">
        {payments.data.items.map((payment) => (
          <PaymentEntry
            key={payment.id}
            payment={payment}
            studentName={studentName}
            language={language}
          />
        ))}
      </ul>
      {more ? (
        <p className="border-t border-border px-5 py-3 text-sm">
          <Link
            to={`${BILLING_ROUTES.PAYMENTS}?subscription=${encodeURIComponent(subscriptionId)}`}
            className="font-medium text-primary hover:underline"
          >
            {t('history.seeAll')}
          </Link>
        </p>
      ) : null}
    </>
  );
}
