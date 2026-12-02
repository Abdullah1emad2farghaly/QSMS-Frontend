import { useTranslation } from 'react-i18next';

import { StatusBadge } from '@/components/ui';

import type { PaymentStatus, SubscriptionStatus } from '../types/billing.types';
import { PAYMENT_TONE, SUBSCRIPTION_TONE } from '../utils/billing-display';

/** PAID / UNPAID / WAIVED, or "No subscription" when there is no record (never "unpaid"). */
export function SubscriptionStatusBadge({ status }: { status: SubscriptionStatus | null }) {
  const { t } = useTranslation('billing');
  return status === null ? (
    <StatusBadge tone="neutral" label={t('subscriptionStatus.NONE')} />
  ) : (
    <StatusBadge tone={SUBSCRIPTION_TONE[status]} label={t(`subscriptionStatus.${status}`)} />
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const { t } = useTranslation('billing');
  return <StatusBadge tone={PAYMENT_TONE[status]} label={t(`paymentStatus.${status}`)} />;
}
