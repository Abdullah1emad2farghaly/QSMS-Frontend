import { Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

import type { ExamStatus } from '../types/exam.types';
import { LIFECYCLE } from '../utils/exam-display';

/**
 * Where the exam is on its path (DRAFT → SCHEDULED → STARTED → COMPLETED →
 * ENDED), from the status the API returned; a CANCELLED exam is shown as
 * stopped. The moves at the start and end times are the API's, never assumed.
 */
export function LifecycleTrack({ status }: { status: ExamStatus }) {
  const { t } = useTranslation('exams');
  const cancelled = status === 'CANCELLED';
  const current = cancelled ? -1 : LIFECYCLE.indexOf(status);

  return (
    <div>
      <h2 className="sr-only">{t('lifecycle.title')}</h2>
      <ol className="grid grid-cols-5 gap-1.5" aria-label={t('lifecycle.title')}>
        {LIFECYCLE.map((step, index) => {
          const done = !cancelled && index < current;
          const here = index === current;
          return (
            <li key={step} aria-current={here ? 'step' : undefined} className="min-w-0 space-y-1.5">
              <span
                aria-hidden
                className={cn(
                  'block h-1.5 rounded-full',
                  done || here ? 'bg-primary' : 'bg-muted',
                  here && step === 'STARTED' && 'bg-success',
                )}
              />
              <span
                className={cn(
                  'flex items-center gap-1 text-[0.7rem] leading-tight sm:text-xs',
                  here ? 'font-semibold text-foreground' : 'text-muted-foreground',
                )}
              >
                {done ? <Check aria-hidden className="size-3 shrink-0 text-primary" /> : null}
                <span className="min-w-0 break-words">{t(`status.${step}`)}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {cancelled ? (
        <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-destructive">
          <X aria-hidden className="size-4" />
          {t('lifecycle.cancelled')}
        </p>
      ) : null}
    </div>
  );
}
