import { Ban, Banknote } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';

import type { BillingMonth, SubscriptionStatus } from '../types/billing.types';
import { RecordPaymentDialog, WaiveDialog } from './BillingDialogs';

/**
 * What the School Manager can do with ONE subscription: record its cash
 * payment or waive it, both only while it is UNPAID (the API decides the
 * rest, e.g. an older unpaid month). Nothing for PAID or WAIVED here: a
 * payment is reversed from the payment itself.
 */
export function SubscriptionActions({
  subscription,
  language,
  size = 'sm',
}: {
  subscription: {
    id: string;
    status: SubscriptionStatus;
    studentName: string;
    month: BillingMonth;
  };
  language: string;
  size?: 'sm' | 'md';
}) {
  const { t } = useTranslation('billing');
  const [open, setOpen] = useState<'pay' | 'waive' | null>(null);
  if (subscription.status !== 'UNPAID') return null;

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size={size}
        onClick={() => setOpen('pay')}
        aria-label={t('pay.openFor', { name: subscription.studentName })}
      >
        <Banknote aria-hidden className="size-4" />
        {t('pay.open')}
      </Button>
      <Button
        size={size}
        variant="secondary"
        onClick={() => setOpen('waive')}
        aria-label={t('waive.openFor', { name: subscription.studentName })}
      >
        <Ban aria-hidden className="size-4" />
        {t('waive.open')}
      </Button>
      <RecordPaymentDialog
        subscription={subscription}
        language={language}
        open={open === 'pay'}
        onOpenChange={(next) => setOpen(next ? 'pay' : null)}
      />
      <WaiveDialog
        subscription={subscription}
        language={language}
        open={open === 'waive'}
        onOpenChange={(next) => setOpen(next ? 'waive' : null)}
      />
    </div>
  );
}
