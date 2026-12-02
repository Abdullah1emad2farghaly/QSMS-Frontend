import { BILLING_TIME_ZONE, type BillingMonth } from '../types/billing.types';

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

export const isBillingMonth = (value: string | null): value is BillingMonth =>
  value !== null && MONTH.test(value);

/** The current billing month (`YYYY-MM`) in Africa/Cairo: the month the API creates. */
export function currentBillingMonth(now = Date.now()): BillingMonth {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: BILLING_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date(now));
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  return `${year}-${month}`;
}

/** The month `delta` months before (negative) or after (positive). */
export function shiftMonth(month: BillingMonth, delta: number): BillingMonth {
  const [year = 1970, number = 1] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, number - 1 + delta, 1));
  return `${String(date.getUTCFullYear())}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** e.g. "December 2026" / "ديسمبر 2026". */
export function formatMonth(month: BillingMonth, language: string): string {
  const [year = 1970, number = 1] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(language, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, number - 1, 1)));
}
