import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

import type { BillingMonth } from '../types/billing.types';
import { formatMonth, shiftMonth } from '../utils/month';

const stepClassName =
  'inline-flex size-10 items-center justify-center rounded-lg border border-input bg-surface hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40';

/**
 * Moves through billing months (Africa/Cairo), one at a time, up to `max`
 * (the current month: later months have no subscriptions yet).
 */
export function MonthStepper({
  value,
  onChange,
  max,
  language,
  className,
}: {
  value: BillingMonth;
  onChange: (month: BillingMonth) => void;
  max: BillingMonth;
  language: string;
  className?: string;
}) {
  const { t } = useTranslation('billing');
  const label = formatMonth(value, language);
  return (
    <div
      role="group"
      aria-label={t('month.label')}
      className={cn('inline-flex items-center gap-2', className)}
    >
      <button
        type="button"
        className={stepClassName}
        aria-label={t('month.previous')}
        onClick={() => onChange(shiftMonth(value, -1))}
      >
        <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
      </button>
      <output
        aria-live="polite"
        className="min-w-40 rounded-lg border border-border bg-surface px-4 py-2 text-center font-semibold tabular-nums"
      >
        {label}
      </output>
      <button
        type="button"
        className={stepClassName}
        aria-label={t('month.next')}
        disabled={value >= max}
        onClick={() => onChange(shiftMonth(value, 1))}
      >
        <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
      </button>
    </div>
  );
}
