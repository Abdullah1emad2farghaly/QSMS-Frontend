import type { StatusTone } from '@/components/ui';
import { hasErrorCode } from '@/lib/axios';

import type { PaymentStatus, SubscriptionStatus } from '../types/billing.types';

export const SUBSCRIPTION_TONE: Record<SubscriptionStatus, StatusTone> = {
  PAID: 'success',
  UNPAID: 'warning',
  WAIVED: 'info',
};

export const PAYMENT_TONE: Record<PaymentStatus, StatusTone> = {
  SUCCESSFUL: 'success',
  REVERSED: 'neutral',
};

/**
 * A subscription or payment that cannot be shown here: malformed id, unknown
 * subscription, or refused (403 never says whether it exists elsewhere).
 */
export function isRecordUnavailable(error: unknown): boolean {
  return hasErrorCode(error, 'ACCESS_DENIED', 'VALIDATION_FAILED', 'SUBSCRIPTION_NOT_FOUND');
}
