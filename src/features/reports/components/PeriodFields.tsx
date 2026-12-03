import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField, Input } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

import { PERIOD_KINDS, type PeriodKind } from '../types/report.types';
import type { PeriodProblem } from '../utils/report-query';

export interface PeriodValue {
  period: PeriodKind;
  /** CUSTOM only, `YYYY-MM-DD` (Africa/Cairo business dates). */
  startDate: string;
  endDate: string;
}

/**
 * The documented periods of a report (this month, last month, all time,
 * custom dates in Africa/Cairo) as one row of choices, and the two dates for
 * CUSTOM. Changes apply at once; `problem` (`periodProblem`) marks the wrong
 * date on its field.
 */
export function PeriodFields({
  value,
  problem,
  onChange,
}: {
  value: PeriodValue;
  problem: PeriodProblem;
  onChange: (patch: Partial<PeriodValue>) => void;
}) {
  const { t } = useTranslation('reports');
  const legendId = useId();
  const startError = problem === 'invalidDate' ? t('period.problems.invalidDate') : undefined;
  const endError = problem === 'startAfterEnd' ? t('period.problems.startAfterEnd') : undefined;

  return (
    <div className="space-y-4">
      <div role="group" aria-labelledby={legendId} className="space-y-2">
        <p id={legendId} className="text-sm font-medium">
          {t('period.label')}
        </p>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:inline-grid sm:grid-cols-4">
          {PERIOD_KINDS.map((kind) => {
            const active = value.period === kind;
            return (
              <button
                key={kind}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ period: kind })}
                className={cn(
                  'h-9 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none',
                  active
                    ? 'bg-surface text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t(`period.kinds.${kind}`)}
              </button>
            );
          })}
        </div>
      </div>
      {value.period === 'CUSTOM' ? (
        <div className="grid gap-4 sm:max-w-md sm:grid-cols-2">
          <FormField label={t('period.start')} error={startError} required>
            {(control) => (
              <Input
                {...control}
                type="date"
                value={value.startDate}
                max={value.endDate || undefined}
                onChange={(event) => onChange({ startDate: event.target.value })}
              />
            )}
          </FormField>
          <FormField label={t('period.end')} error={endError} required>
            {(control) => (
              <Input
                {...control}
                type="date"
                value={value.endDate}
                min={value.startDate || undefined}
                onChange={(event) => onChange({ endDate: event.target.value })}
              />
            )}
          </FormField>
        </div>
      ) : null}
    </div>
  );
}
